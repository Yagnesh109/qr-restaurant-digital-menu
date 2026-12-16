import { NextRequest } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { ok, fail } from "@/lib/api-response";
import { getCurrentAdmin } from "@/lib/auth";
import { ensureSubscriptionColumn } from "@/lib/subscription";

export async function GET(req: NextRequest) {
  await ensureSeeded();
  await ensureSubscriptionColumn();
  const user = await getCurrentAdmin();
  if (!user || user.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const status = req.nextUrl.searchParams.get("status") || "all";
  const q = (req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();

  const db = getDb();
  let sql = `
    SELECT r.*, u.name as owner_name, u.email as owner_email, u.phone as owner_phone,
      (SELECT COUNT(*) FROM menus m WHERE m.restaurant_id = r.id) as menu_count,
      (SELECT COUNT(*) FROM scan_events s WHERE s.restaurant_id = r.id) as scan_count
    FROM restaurants r
    INNER JOIN users u ON u.id = r.owner_id
    WHERE r.deleted_at IS NULL
  `;
  const params: string[] = [];

  if (status && status !== "all") {
    sql += " AND r.status = ?";
    params.push(status);
  }
  if (q) {
    sql +=
      " AND (LOWER(r.name) LIKE ? OR LOWER(r.slug) LIKE ? OR LOWER(u.email) LIKE ?)";
    const pattern = `%${q}%`;
    params.push(pattern, pattern, pattern);
  }

  sql += " ORDER BY CASE WHEN r.status = 'pending' THEN 0 ELSE 1 END, r.created_at DESC";

  const restaurants = await db.prepare(sql).all(...params);
  return ok({ restaurants });
}
