import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { assertCategoryOwnership, getCurrentUser } from "@/lib/auth";
import { syncPublishedMenuIfLive } from "@/lib/menu-service";
import { ensureOwnerExtensions } from "@/lib/owner-db";
import type { ItemRecord } from "@/types/menu";

const patchCategorySchema = z.object({
  name: z.string().trim().min(1).optional(),
  is_enabled: z.boolean().optional(),
  duplicate: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  await ensureOwnerExtensions();
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const owned = await assertCategoryOwnership(id, user.id);
  if (!owned) return fail("Category not found.", 404);

  const body = await req.json();
  const parsed = patchCategorySchema.safeParse(body);
  if (!parsed.success) {
    return fail("Invalid input.", 400);
  }

  const db = getDb();

  // FR-MB-10: Duplicate category
  if (parsed.data.duplicate) {
    const newCatId = crypto.randomUUID();
    const maxOrder = Number(
      ((
        await db
          .prepare(
            "SELECT COALESCE(MAX(sort_order), 0) as m FROM categories WHERE menu_id = ?"
          )
          .get(owned.menu.id)
      ) as { m: number | string } | undefined)?.m ?? 0
    );

    await db.prepare(
      "INSERT INTO categories (id, menu_id, name, sort_order) VALUES (?, ?, ?, ?)"
    ).run(
      newCatId,
      owned.menu.id,
      `${owned.category.name} (Copy)`,
      maxOrder + 1
    );

    const items = (await db
      .prepare("SELECT * FROM items WHERE category_id = ? ORDER BY sort_order ASC")
      .all(owned.category.id)) as unknown as ItemRecord[];

    const insertItem = db.prepare(`
      INSERT INTO items (id, category_id, name, description, price, image_url, is_veg, is_available, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const item of items) {
      await insertItem.run(
        crypto.randomUUID(),
        newCatId,
        item.name,
        item.description,
        item.price,
        item.image_url,
        Boolean(item.is_veg),
        Boolean(item.is_available),
        item.sort_order
      );
    }

    await syncPublishedMenuIfLive(owned.menu.id);

    const newCat = await db
      .prepare("SELECT * FROM categories WHERE id = ?")
      .get(newCatId);
    return ok({ category: newCat }, 201);
  }

  if (parsed.data.name !== undefined || parsed.data.is_enabled !== undefined) {
    const nextName = parsed.data.name ?? owned.category.name;
    const nextEnabled =
      parsed.data.is_enabled !== undefined
        ? Boolean(parsed.data.is_enabled)
        : owned.category.is_enabled !== 0 && owned.category.is_enabled !== false;
    await db
      .prepare("UPDATE categories SET name = ?, is_enabled = ? WHERE id = ?")
      .run(nextName, nextEnabled, owned.category.id);
    await syncPublishedMenuIfLive(owned.menu.id);
  }

  const updated = await db
    .prepare("SELECT * FROM categories WHERE id = ?")
    .get(owned.category.id);
  return ok({ category: updated });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const owned = await assertCategoryOwnership(id, user.id);
  if (!owned) return fail("Category not found.", 404);

  const db = getDb();
  await db.prepare("DELETE FROM categories WHERE id = ?").run(owned.category.id);
  await syncPublishedMenuIfLive(owned.menu.id);
  return ok({ message: "Category deleted." });
}
