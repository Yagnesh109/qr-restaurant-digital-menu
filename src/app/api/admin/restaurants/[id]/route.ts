import { NextRequest } from "next/server";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { getCurrentAdmin } from "@/lib/auth";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentAdmin();
  if (!user || user.role !== "admin") {
    return fail("Admin access required.", 403);
  }
  const { id } = await params;

  const db = getDb();
  const restaurant = await db
    .prepare(
      `SELECT r.*, u.name as owner_name, u.email as owner_email, u.phone as owner_phone, u.verified as owner_verified
       FROM restaurants r
       INNER JOIN users u ON u.id = r.owner_id
       WHERE r.id = ?`
    )
    .get(id);

  if (!restaurant) return fail("Restaurant not found.", 404);

  const history = await db
    .prepare(
      "SELECT * FROM restaurant_status_history WHERE restaurant_id = ? ORDER BY created_at DESC"
    )
    .all(id);

  const menus = await db
    .prepare("SELECT * FROM menus WHERE restaurant_id = ? ORDER BY created_at DESC")
    .all(id);

  return ok({ restaurant, history, menus });
}
