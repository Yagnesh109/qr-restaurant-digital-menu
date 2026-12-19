import { NextRequest } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { ok, fail } from "@/lib/api-response";
import { getCurrentAdmin } from "@/lib/auth";
import { ensureSubscriptionColumn } from "@/lib/subscription";

type PeriodKey = "7d" | "30d" | "12m";

interface TrendPoint {
  label: string;
  count: number;
}

function buildBuckets(period: PeriodKey): Array<{ key: string; label: string }> {
  const now = new Date();
  const buckets: Array<{ key: string; label: string }> = [];

  if (period === "12m") {
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-US", { month: "short" });
      buckets.push({ key, label });
    }
    return buckets;
  }

  const days = period === "30d" ? 30 : 7;
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const label =
      period === "7d"
        ? d.toLocaleDateString("en-US", { weekday: "short" })
        : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    buckets.push({ key, label });
  }
  return buckets;
}

function bucketDates(
  rows: Array<{ dt: string | Date | null }>,
  period: PeriodKey,
  buckets: Array<{ key: string; label: string }>
): TrendPoint[] {
  const counts = new Map<string, number>();
  for (const b of buckets) counts.set(b.key, 0);

  for (const row of rows) {
    if (!row.dt) continue;
    const d = new Date(row.dt);
    if (Number.isNaN(d.getTime())) continue;
    const key =
      period === "12m"
        ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
        : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    if (counts.has(key)) {
      counts.set(key, (counts.get(key) || 0) + 1);
    }
  }

  return buckets.map((b) => ({ label: b.label, count: counts.get(b.key) || 0 }));
}

export async function GET(req: NextRequest) {
  await ensureSeeded();
  await ensureSubscriptionColumn();
  const user = await getCurrentAdmin();
  if (!user || user.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const rawPeriod = req.nextUrl.searchParams.get("period") || "7d";
  const period: PeriodKey =
    rawPeriod === "30d" || rawPeriod === "12m" ? rawPeriod : "7d";

  const db = getDb();

  const statsRow = await db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM restaurants WHERE deleted_at IS NULL) as "totalRestaurants",
        (SELECT COUNT(*) FROM restaurants WHERE status = 'pending' AND deleted_at IS NULL) as "pendingCount",
        (SELECT COUNT(*) FROM restaurants WHERE status = 'approved' AND deleted_at IS NULL) as "activeCount",
        (SELECT COUNT(*) FROM restaurants WHERE status = 'suspended' AND deleted_at IS NULL) as "suspendedCount",
        (SELECT COUNT(*) FROM restaurants WHERE status = 'changes_required' AND deleted_at IS NULL) as "changesRequiredCount",
        (SELECT COUNT(*) FROM restaurants WHERE subscription_active = 0 AND deleted_at IS NULL) as "subscriptionIssuesCount",
        (SELECT COUNT(*) FROM users) as "totalUsers",
        (SELECT COUNT(*) FROM users WHERE role = 'owner') as "totalOwners",
        (SELECT COUNT(*) FROM menus WHERE status = 'published') as "publishedMenusCount",
        (SELECT COUNT(*) FROM menus) as "totalMenusCount",
        (SELECT COUNT(*) FROM qr_codes) as "totalQrCodes",
        (SELECT COUNT(*) FROM scan_events) as "totalScans",
        (SELECT COUNT(*) FROM abuse_reports WHERE status = 'open') as "openAbuseReports"`
    )
    .get<Record<string, unknown>>();

  let totalOrders = 0;
  let orderDates: Array<{ dt: string | Date | null }> = [];
  try {
    const orderCountRow = await db
      .prepare("SELECT COUNT(*) as cnt FROM orders")
      .get<{ cnt: number }>();
    totalOrders = Number(orderCountRow?.cnt || 0);
    orderDates = await db
      .prepare("SELECT created_at as dt FROM orders")
      .all<{ dt: string | Date | null }>();
  } catch {
    // orders table may not exist yet in fresh environments
  }

  const [restaurantDates, scanDates, recentActivity, pendingRestaurants, recentRestaurants, topRestaurantsByScans] =
    await Promise.all([
      db
        .prepare("SELECT created_at as dt FROM restaurants WHERE deleted_at IS NULL")
        .all<{ dt: string | Date | null }>(),
      db
        .prepare("SELECT scanned_at as dt FROM scan_events")
        .all<{ dt: string | Date | null }>(),
      db
        .prepare("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 10")
        .all(),
      db
        .prepare(
          `SELECT r.id, r.name, r.slug, r.status, r.created_at, u.name as owner_name
           FROM restaurants r
           INNER JOIN users u ON u.id = r.owner_id
           WHERE r.status IN ('pending', 'changes_required') AND r.deleted_at IS NULL
           ORDER BY r.created_at ASC
           LIMIT 6`
        )
        .all(),
      db
        .prepare(
          `SELECT r.id, r.name, r.slug, r.status, r.subscription_active, r.created_at,
            u.name as owner_name, u.email as owner_email
           FROM restaurants r
           INNER JOIN users u ON u.id = r.owner_id
           WHERE r.deleted_at IS NULL
           ORDER BY r.created_at DESC
           LIMIT 6`
        )
        .all(),
      db
        .prepare(
          `SELECT r.id, r.name, r.slug, r.status, COUNT(s.id) as scan_count
           FROM restaurants r
           LEFT JOIN scan_events s ON s.restaurant_id = r.id
           WHERE r.deleted_at IS NULL
           GROUP BY r.id, r.name, r.slug, r.status
           ORDER BY scan_count DESC
           LIMIT 6`
        )
        .all(),
    ]);

  let blockedUsersCount = 0;
  try {
    const lockedRows = await db
      .prepare("SELECT lockout_until FROM users WHERE lockout_until IS NOT NULL")
      .all<{ lockout_until: string }>();
    const nowMs = Date.now();
    blockedUsersCount = lockedRows.filter(
      (r) => new Date(r.lockout_until).getTime() > nowMs
    ).length;
  } catch {
    blockedUsersCount = 0;
  }

  const buckets = buildBuckets(period);

  return ok({
    period,
    stats: {
      totalRestaurants: Number(statsRow?.totalRestaurants || 0),
      pendingCount: Number(statsRow?.pendingCount || 0),
      activeCount: Number(statsRow?.activeCount || 0),
      suspendedCount: Number(statsRow?.suspendedCount || 0),
      changesRequiredCount: Number(statsRow?.changesRequiredCount || 0),
      subscriptionIssuesCount: Number(statsRow?.subscriptionIssuesCount || 0),
      blockedUsersCount,
      totalUsers: Number(statsRow?.totalUsers || 0),
      totalOwners: Number(statsRow?.totalOwners || 0),
      publishedMenusCount: Number(statsRow?.publishedMenusCount || 0),
      totalMenusCount: Number(statsRow?.totalMenusCount || 0),
      draftMenusCount: Math.max(
        0,
        Number(statsRow?.totalMenusCount || 0) - Number(statsRow?.publishedMenusCount || 0)
      ),
      totalQrCodes: Number(statsRow?.totalQrCodes || 0),
      totalScans: Number(statsRow?.totalScans || 0),
      totalOrders,
      openAbuseReports: Number(statsRow?.openAbuseReports || 0),
      hasBillingData: false,
      currentPeriodRevenue: 0,
    },
    trends: {
      registrations: bucketDates(restaurantDates, period, buckets),
      scans: bucketDates(scanDates, period, buckets),
      orders: bucketDates(orderDates, period, buckets),
    },
    recentActivity,
    pendingRestaurants,
    recentRestaurants,
    topRestaurantsByScans,
  });
}
