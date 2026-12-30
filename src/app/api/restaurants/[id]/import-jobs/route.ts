import { NextRequest } from "next/server";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { assertRestaurantOwnership, getCurrentUser } from "@/lib/auth";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const restaurant = await assertRestaurantOwnership(id, user.id);
  if (!restaurant) return fail("Restaurant not found.", 404);

  const db = getDb();
  const jobs = await db
    .prepare(
      `SELECT ij.*, m.name as menu_name
       FROM import_jobs ij
       LEFT JOIN menus m ON m.id = ij.menu_id
       WHERE ij.restaurant_id = ?
       ORDER BY ij.created_at DESC
       LIMIT 30`
    )
    .all(restaurant.id);

  return ok({ jobs });
}
