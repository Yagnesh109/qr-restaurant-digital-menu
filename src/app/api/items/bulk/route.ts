import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { assertItemOwnership, getCurrentUser } from "@/lib/auth";
import { syncPublishedMenuIfLive } from "@/lib/menu-service";

const bulkSchema = z.object({
  itemIds: z.array(z.string()).min(1),
  action: z.enum(["mark_unavailable", "mark_available", "delete"]),
});

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);

  const body = await req.json();
  const parsed = bulkSchema.safeParse(body);
  if (!parsed.success) {
    return fail("Invalid bulk action payload.", 400);
  }

  // Verify tenant ownership of every item before mutating any
  const menuIds = new Set<string>();
  for (const itemId of parsed.data.itemIds) {
    const owned = await assertItemOwnership(itemId, user.id);
    if (!owned) {
      return fail("One or more items were not found or unauthorized.", 403);
    }
    menuIds.add(owned.menu.id);
  }

  const db = getDb();
  if (parsed.data.action === "delete") {
    const stmt = db.prepare("DELETE FROM items WHERE id = ?");
    for (const id of parsed.data.itemIds) await stmt.run(id);
  } else {
    const val = parsed.data.action === "mark_available";
    const stmt = db.prepare("UPDATE items SET is_available = ? WHERE id = ?");
    for (const id of parsed.data.itemIds) await stmt.run(val, id);
  }

  for (const menuId of menuIds) {
    await syncPublishedMenuIfLive(menuId);
  }

  return ok({ updatedCount: parsed.data.itemIds.length });
}
