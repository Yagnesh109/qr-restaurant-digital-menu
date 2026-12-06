import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { assertMenuOwnership, getCurrentUser } from "@/lib/auth";
import { syncPublishedMenuIfLive } from "@/lib/menu-service";

const createCategorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required."),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const owned = await assertMenuOwnership(id, user.id);
  if (!owned) return fail("Menu not found.", 404);

  const body = await req.json();
  const parsed = createCategorySchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Invalid category name.", 400);
  }

  const db = getDb();
  const maxOrder = Number(
    ((
      await db
        .prepare(
          "SELECT COALESCE(MAX(sort_order), -1) as m FROM categories WHERE menu_id = ?"
        )
        .get(owned.menu.id)
    ) as { m: number | string } | undefined)?.m ?? -1
  );

  const catId = crypto.randomUUID();
  await db.prepare(
    "INSERT INTO categories (id, menu_id, name, sort_order) VALUES (?, ?, ?, ?)"
  ).run(catId, owned.menu.id, parsed.data.name, maxOrder + 1);

  await syncPublishedMenuIfLive(owned.menu.id);

  const category = await db
    .prepare("SELECT * FROM categories WHERE id = ?")
    .get(catId);
  return ok({ category }, 201);
}
