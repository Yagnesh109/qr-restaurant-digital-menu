import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import {
  assertCategoryOwnership,
  assertItemOwnership,
  getCurrentUser,
} from "@/lib/auth";
import { parsePriceToSmallestUnit } from "@/lib/currency";
import { syncPublishedMenuIfLive } from "@/lib/menu-service";
import { ensureOwnerExtensions } from "@/lib/owner-db";
import { sanitizeImageUrl } from "@/lib/validation";

const patchItemSchema = z.object({
  name: z.string().trim().min(1).optional(),
  description: z.string().trim().optional(),
  price: z.union([z.number(), z.string()]).optional(),
  priceInSmallestUnit: z.number().int().nonnegative().optional(),
  image_url: z.string().nullable().optional(),
  is_veg: z.boolean().optional(),
  is_available: z.boolean().optional(),
  is_featured: z.boolean().optional(),
  category_id: z.string().optional(),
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

  const owned = await assertItemOwnership(id, user.id);
  if (!owned) return fail("Item not found.", 404);

  const body = await req.json();
  const parsed = patchItemSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Invalid item update.", 400);
  }

  const db = getDb();

  if (parsed.data.duplicate) {
    const newId = crypto.randomUUID();
    const maxOrder = Number(
      ((
        await db
          .prepare(
            "SELECT COALESCE(MAX(sort_order), 0) as m FROM items WHERE category_id = ?"
          )
          .get(owned.item.category_id)
      ) as { m: number | string } | undefined)?.m ?? 0
    );

    await db.prepare(`
      INSERT INTO items (
        id, category_id, name, description, price, image_url, is_veg, is_available, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newId,
      owned.item.category_id,
      `${owned.item.name} (Copy)`,
      owned.item.description,
      owned.item.price,
      owned.item.image_url,
      Boolean(owned.item.is_veg),
      Boolean(owned.item.is_available),
      maxOrder + 1
    );
    await syncPublishedMenuIfLive(owned.menu.id);
    const copy = await db.prepare("SELECT * FROM items WHERE id = ?").get(newId);
    return ok({ item: copy }, 201);
  }

  let nextPrice = owned.item.price;
  if (parsed.data.priceInSmallestUnit !== undefined) {
    nextPrice = parsed.data.priceInSmallestUnit;
  } else if (parsed.data.price !== undefined) {
    const p = parsePriceToSmallestUnit(parsed.data.price);
    if (p === null) return fail("Invalid price value.", 400);
    nextPrice = p;
  }

  let nextCategoryId = owned.item.category_id;
  if (parsed.data.category_id && parsed.data.category_id !== owned.item.category_id) {
    const targetCat = await assertCategoryOwnership(parsed.data.category_id, user.id);
    if (!targetCat || targetCat.menu.id !== owned.menu.id) {
      return fail("Target category not found in this menu.", 400);
    }
    nextCategoryId = targetCat.category.id;
  }

  const nextImg =
    parsed.data.image_url !== undefined
      ? sanitizeImageUrl(parsed.data.image_url)
      : owned.item.image_url;

  const nextVeg =
    parsed.data.is_veg !== undefined ? Boolean(parsed.data.is_veg) : Boolean(owned.item.is_veg);
  const nextAvailable =
    parsed.data.is_available !== undefined ? Boolean(parsed.data.is_available) : Boolean(owned.item.is_available);
  const nextFeatured =
    parsed.data.is_featured !== undefined
      ? Boolean(parsed.data.is_featured)
      : Boolean(owned.item.is_featured);

  await db.prepare(`
    UPDATE items
    SET category_id = ?, name = ?, description = ?, price = ?, image_url = ?,
        is_veg = ?, is_available = ?, is_featured = ?
    WHERE id = ?
  `).run(
    nextCategoryId,
    parsed.data.name ?? owned.item.name,
    parsed.data.description ?? owned.item.description,
    nextPrice,
    nextImg,
    nextVeg,
    nextAvailable,
    nextFeatured,
    owned.item.id
  );

  await syncPublishedMenuIfLive(owned.menu.id);

  const updated = await db
    .prepare("SELECT * FROM items WHERE id = ?")
    .get(owned.item.id);
  return ok({ item: updated });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const owned = await assertItemOwnership(id, user.id);
  if (!owned) return fail("Item not found.", 404);

  const db = getDb();
  await db.prepare("DELETE FROM items WHERE id = ?").run(owned.item.id);
  await syncPublishedMenuIfLive(owned.menu.id);
  return ok({ message: "Item deleted." });
}
