import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import {
  assertCategoryOwnership,
  assertMenuOwnership,
  getCurrentUser,
} from "@/lib/auth";
import { syncPublishedMenuIfLive } from "@/lib/menu-service";

const reorderSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("categories"),
    menuId: z.string(),
    orderedIds: z.array(z.string()).min(1),
  }),
  z.object({
    type: z.literal("items"),
    menuId: z.string(),
    updates: z.array(
      z.object({
        itemId: z.string(),
        categoryId: z.string(),
        sortOrder: z.number().int().nonnegative(),
      })
    ),
  }),
]);

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);

  const body = await req.json();
  const parsed = reorderSchema.safeParse(body);
  if (!parsed.success) {
    return fail("Invalid reorder payload.", 400);
  }

  const ownedMenu = await assertMenuOwnership(parsed.data.menuId, user.id);
  if (!ownedMenu) return fail("Menu not found.", 404);

  const db = getDb();

  if (parsed.data.type === "categories") {
    const stmt = db.prepare(
      "UPDATE categories SET sort_order = ? WHERE id = ? AND menu_id = ?"
    );
    for (let index = 0; index < parsed.data.orderedIds.length; index++) {
      await stmt.run(index, parsed.data.orderedIds[index], ownedMenu.menu.id);
    }
    await syncPublishedMenuIfLive(ownedMenu.menu.id);
    return ok({ message: "Categories reordered." });
  }

  for (const upd of parsed.data.updates) {
    const ownedCat = await assertCategoryOwnership(upd.categoryId, user.id);
    if (!ownedCat || ownedCat.menu.id !== ownedMenu.menu.id) {
      return fail("Invalid target category.", 403);
    }
  }

  const stmt = db.prepare(
    `UPDATE items SET category_id = ?, sort_order = ?
     WHERE id = ? AND category_id IN (SELECT id FROM categories WHERE menu_id = ?)`
  );
  for (const upd of parsed.data.updates) {
    await stmt.run(upd.categoryId, upd.sortOrder, upd.itemId, ownedMenu.menu.id);
  }

  await syncPublishedMenuIfLive(ownedMenu.menu.id);
  return ok({ message: "Items reordered." });
}
