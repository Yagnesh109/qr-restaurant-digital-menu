import { NextRequest } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { ok, fail } from "@/lib/api-response";
import { getCurrentAdmin } from "@/lib/auth";

export async function GET(req: NextRequest) {
  await ensureSeeded();
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const restaurantFilter = req.nextUrl.searchParams.get("restaurantId") || "all";
  const db = getDb();

  const restaurants = await db
    .prepare(
      `SELECT r.id, r.name, r.slug, r.status, r.created_at,
        (SELECT COUNT(*) FROM menus m WHERE m.restaurant_id = r.id) as menu_count,
        (SELECT COUNT(*) FROM scan_events s WHERE s.restaurant_id = r.id) as scan_count
       FROM restaurants r
       WHERE r.deleted_at IS NULL
       ORDER BY scan_count DESC, r.created_at DESC`
    )
    .all<Record<string, unknown>>();

  const qrRows = await db
    .prepare(
      `SELECT q.id, q.short_code, q.table_label, r.id as restaurant_id, r.name as restaurant_name,
        m.name as menu_name,
        (SELECT COUNT(*) FROM scan_events s WHERE s.qr_code_id = q.id) as total_scans,
        (SELECT MAX(s.scanned_at) FROM scan_events s WHERE s.qr_code_id = q.id) as last_scanned
       FROM qr_codes q
       INNER JOIN restaurants r ON r.id = q.restaurant_id
       INNER JOIN menus m ON m.id = q.menu_id
       WHERE r.deleted_at IS NULL
       ORDER BY total_scans DESC
       LIMIT 50`
    )
    .all<Record<string, unknown>>();

  let totalOwners = 0;
  let publishedMenus = 0;
  let totalScans = 0;
  let todayScans = 0;
  let monthScans = 0;

  const ownerRow = await db
    .prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'owner'")
    .get<{ cnt: number }>();
  totalOwners = Number(ownerRow?.cnt || 0);

  const menuRow = await db
    .prepare("SELECT COUNT(*) as cnt FROM menus WHERE status = 'published'")
    .get<{ cnt: number }>();
  publishedMenus = Number(menuRow?.cnt || 0);

  const scanDates = await db
    .prepare(
      restaurantFilter !== "all"
        ? "SELECT scanned_at FROM scan_events WHERE restaurant_id = ?"
        : "SELECT scanned_at FROM scan_events"
    )
    .all<{ scanned_at: string }>(...(restaurantFilter !== "all" ? [restaurantFilter] : []));

  totalScans = scanDates.length;
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const monthStr = now.toISOString().slice(0, 7);
  for (const s of scanDates) {
    if (!s.scanned_at) continue;
    if (String(s.scanned_at).startsWith(todayStr)) todayScans++;
    if (String(s.scanned_at).startsWith(monthStr)) monthScans++;
  }

  let orders: Array<Record<string, unknown>> = [];
  let orderStatsByRestaurant: Array<Record<string, unknown>> = [];
  try {
    orders = await db
      .prepare(
        restaurantFilter !== "all"
          ? "SELECT id, restaurant_id, status, total_amount, created_at FROM orders WHERE restaurant_id = ?"
          : "SELECT id, restaurant_id, status, total_amount, created_at FROM orders"
      )
      .all<Record<string, unknown>>(...(restaurantFilter !== "all" ? [restaurantFilter] : []));

    orderStatsByRestaurant = await db
      .prepare(
        `SELECT r.id, r.name as restaurant_name,
          COUNT(o.id) as total_orders,
          SUM(CASE WHEN o.status = 'served' THEN 1 ELSE 0 END) as completed_orders,
          SUM(CASE WHEN o.status = 'cancelled' THEN 1 ELSE 0 END) as cancelled_orders,
          COALESCE(SUM(o.total_amount), 0) as order_volume
         FROM restaurants r
         LEFT JOIN orders o ON o.restaurant_id = r.id
         WHERE r.deleted_at IS NULL
         GROUP BY r.id, r.name
         ORDER BY total_orders DESC`
      )
      .all<Record<string, unknown>>();
  } catch {
    orders = [];
    orderStatsByRestaurant = [];
  }

  // Build 7-day trend buckets
  const build7Days = (dates: Array<string | null | undefined>) => {
    const map = new Map<string, number>();
    const keys: Array<{ key: string; label: string }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-US", { weekday: "short" });
      keys.push({ key, label });
      map.set(key, 0);
    }
    for (const dt of dates) {
      if (!dt) continue;
      const key = String(dt).slice(0, 10);
      if (map.has(key)) map.set(key, (map.get(key) || 0) + 1);
    }
    return keys.map((k) => ({ label: k.label, count: map.get(k.key) || 0 }));
  };

  const pendingOrders = orders.filter((o) => o.status === "pending").length;
  const completedOrders = orders.filter((o) => o.status === "served").length;
  const cancelledOrders = orders.filter((o) => o.status === "cancelled").length;

  return ok({
    summary: {
      totalRestaurants: restaurants.length,
      activeRestaurants: restaurants.filter((r) => r.status === "approved").length,
      suspendedRestaurants: restaurants.filter((r) => r.status === "suspended").length,
      pendingRestaurants: restaurants.filter((r) => r.status === "pending").length,
      totalOwners,
      publishedMenus,
      totalScans,
      todayScans,
      monthScans,
      totalOrders: orders.length,
      pendingOrders,
      completedOrders,
      cancelledOrders,
    },
    trends: {
      registrations7d: build7Days(restaurants.map((r) => String(r.created_at))),
      scans7d: build7Days(scanDates.map((s) => s.scanned_at)),
      orders7d: build7Days(orders.map((o) => String(o.created_at))),
    },
    restaurants: restaurants.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      slug: String(r.slug),
      status: String(r.status),
      menu_count: Number(r.menu_count || 0),
      scan_count: Number(r.scan_count || 0),
      created_at: String(r.created_at),
    })),
    qrCodes: qrRows
      .filter((q) => restaurantFilter === "all" || String(q.restaurant_id) === restaurantFilter)
      .map((q) => ({
        id: String(q.id),
        short_code: String(q.short_code),
        table_label: q.table_label ? String(q.table_label) : "General",
        restaurant_name: String(q.restaurant_name),
        menu_name: String(q.menu_name),
        total_scans: Number(q.total_scans || 0),
        last_scanned: q.last_scanned ? String(q.last_scanned) : null,
      })),
    orderStatsByRestaurant: orderStatsByRestaurant
      .filter((o) => restaurantFilter === "all" || String(o.id) === restaurantFilter)
      .map((o) => ({
        id: String(o.id),
        restaurant_name: String(o.restaurant_name),
        total_orders: Number(o.total_orders || 0),
        completed_orders: Number(o.completed_orders || 0),
        cancelled_orders: Number(o.cancelled_orders || 0),
        order_volume: Number(o.order_volume || 0),
      })),
  });
}
