import { NextRequest } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { ok, fail } from "@/lib/api-response";
import { getCurrentAdmin } from "@/lib/auth";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await ensureSeeded();
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const { id } = await context.params;
  const db = getDb();

  const owner = await db
    .prepare(
      `SELECT id, name, email, phone, verified, lockout_until, created_at, updated_at
       FROM users
       WHERE id = ? AND role = 'owner'`
    )
    .get<Record<string, unknown>>(id);

  if (!owner) {
    return fail("Owner not found.", 404);
  }

  const restaurants = await db
    .prepare(
      `SELECT r.id, r.name, r.slug, r.status, r.currency, r.created_at,
        (SELECT COUNT(*) FROM menus m WHERE m.restaurant_id = r.id) as menu_count,
        (SELECT COUNT(*) FROM scan_events s WHERE s.restaurant_id = r.id) as scan_count
       FROM restaurants r
       WHERE r.owner_id = ? AND r.deleted_at IS NULL
       ORDER BY r.created_at DESC`
    )
    .all(id);

  const history = await db
    .prepare(
      `SELECT h.id, h.restaurant_id, r.name as restaurant_name, h.from_status, h.to_status, h.reason, h.created_at
       FROM restaurant_status_history h
       INNER JOIN restaurants r ON r.id = h.restaurant_id
       WHERE r.owner_id = ?
       ORDER BY h.created_at DESC
       LIMIT 15`
    )
    .all(id);

  return ok({ owner, restaurants, history });
}
