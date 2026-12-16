import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { ok, fail } from "@/lib/api-response";
import { getCurrentAdmin } from "@/lib/auth";

export async function GET() {
  await ensureSeeded();
  const user = await getCurrentAdmin();
  if (!user || user.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const db = getDb();
  const stats = await db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM restaurants WHERE status = 'pending' AND deleted_at IS NULL) as "pendingCount",
        (SELECT COUNT(*) FROM restaurants WHERE status = 'approved' AND deleted_at IS NULL) as "activeCount",
        (SELECT COUNT(*) FROM restaurants WHERE status = 'suspended' AND deleted_at IS NULL) as "suspendedCount",
        (SELECT COUNT(*) FROM restaurants WHERE status = 'changes_required' AND deleted_at IS NULL) as "changesRequiredCount",
        (SELECT COUNT(*) FROM menus WHERE status = 'published') as "publishedMenusCount",
        (SELECT COUNT(*) FROM menus) as "totalMenusCount",
        (SELECT COUNT(*) FROM qr_codes) as "totalQrCodes",
        (SELECT COUNT(*) FROM scan_events) as "totalScans",
        (SELECT COUNT(*) FROM abuse_reports WHERE status = 'open') as "openAbuseReports"`
    )
    .get();

  const recentActivity = await db
    .prepare("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 12")
    .all();

  const topRestaurantsByScans = await db
    .prepare(
      `SELECT r.id, r.name, r.slug, r.status, COUNT(s.id) as scan_count
       FROM restaurants r
       LEFT JOIN scan_events s ON s.restaurant_id = r.id
       WHERE r.deleted_at IS NULL
       GROUP BY r.id, r.name, r.slug, r.status
       ORDER BY scan_count DESC
       LIMIT 10`
    )
    .all();

  return ok({ stats, recentActivity, topRestaurantsByScans });
}
