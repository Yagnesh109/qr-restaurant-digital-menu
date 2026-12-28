import { NextRequest } from "next/server";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { assertRestaurantOwnership, getCurrentUser } from "@/lib/auth";
import { ensureOwnerExtensions } from "@/lib/owner-db";
import { ensureSubscriptionColumn } from "@/lib/subscription";

export async function GET(req: NextRequest) {
  await ensureSubscriptionColumn();
  await ensureOwnerExtensions();

  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);

  const restaurantIdParam = req.nextUrl.searchParams.get("restaurantId");
  const db = getDb();

  if (restaurantIdParam) {
    const owned = await assertRestaurantOwnership(restaurantIdParam, user.id);
    if (!owned) return fail("Restaurant not found.", 404);
  }

  const todayIso = new Date().toISOString().slice(0, 10);

  const restaurants = (await db
    .prepare(
      `SELECT r.*,
        (SELECT COUNT(*) FROM menus m WHERE m.restaurant_id = r.id) as menu_count,
        (SELECT COUNT(*) FROM menus m WHERE m.restaurant_id = r.id AND m.status = 'published') as published_menu_count,
        (SELECT COUNT(*) FROM scan_events s WHERE s.restaurant_id = r.id) as scan_count,
        (SELECT COUNT(*) FROM qr_codes q WHERE q.restaurant_id = r.id) as qr_count,
        (SELECT COUNT(*) FROM orders o WHERE o.restaurant_id = r.id) as order_count,
        (SELECT COUNT(*) FROM orders o WHERE o.restaurant_id = r.id AND o.created_at >= ?) as today_order_count
       FROM restaurants r
       WHERE r.owner_id = ? AND r.deleted_at IS NULL
       ORDER BY r.created_at DESC`
    )
    .all(todayIso, user.id)) as Array<Record<string, unknown>>;

  const scopedRestaurants = restaurantIdParam
    ? restaurants.filter((r) => r.id === restaurantIdParam)
    : restaurants;

  const summary = {
    totalRestaurants: scopedRestaurants.length,
    totalMenus: scopedRestaurants.reduce(
      (sum, r) => sum + Number(r.menu_count || 0),
      0
    ),
    liveMenus: scopedRestaurants.reduce(
      (sum, r) => sum + Number(r.published_menu_count || 0),
      0
    ),
    totalScans: scopedRestaurants.reduce(
      (sum, r) => sum + Number(r.scan_count || 0),
      0
    ),
    todayOrders: scopedRestaurants.reduce(
      (sum, r) => sum + Number(r.today_order_count || 0),
      0
    ),
    pendingApprovals: scopedRestaurants.filter(
      (r) => r.status === "pending" || r.status === "changes_required"
    ).length,
    totalQrCodes: scopedRestaurants.reduce(
      (sum, r) => sum + Number(r.qr_count || 0),
      0
    ),
  };

  const recentOrders = await db
    .prepare(
      restaurantIdParam
        ? `SELECT o.id, o.order_code, o.restaurant_id, o.table_number, o.customer_name,
                  o.status, o.total_amount, o.created_at, r.name as restaurant_name, r.currency,
                  (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.id) as item_count
           FROM orders o
           JOIN restaurants r ON r.id = o.restaurant_id
           WHERE r.owner_id = ? AND o.restaurant_id = ? AND r.deleted_at IS NULL
           ORDER BY o.created_at DESC
           LIMIT 6`
        : `SELECT o.id, o.order_code, o.restaurant_id, o.table_number, o.customer_name,
                  o.status, o.total_amount, o.created_at, r.name as restaurant_name, r.currency,
                  (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.id) as item_count
           FROM orders o
           JOIN restaurants r ON r.id = o.restaurant_id
           WHERE r.owner_id = ? AND r.deleted_at IS NULL
           ORDER BY o.created_at DESC
           LIMIT 6`
    )
    .all(...(restaurantIdParam ? [user.id, restaurantIdParam] : [user.id]));

  const recentActivity = await db
    .prepare(
      restaurantIdParam
        ? `SELECT h.id, h.restaurant_id, h.from_status, h.to_status, h.reason, h.created_at,
                  r.name as restaurant_name
           FROM restaurant_status_history h
           JOIN restaurants r ON r.id = h.restaurant_id
           WHERE r.owner_id = ? AND h.restaurant_id = ? AND r.deleted_at IS NULL
           ORDER BY h.created_at DESC
           LIMIT 6`
        : `SELECT h.id, h.restaurant_id, h.from_status, h.to_status, h.reason, h.created_at,
                  r.name as restaurant_name
           FROM restaurant_status_history h
           JOIN restaurants r ON r.id = h.restaurant_id
           WHERE r.owner_id = ? AND r.deleted_at IS NULL
           ORDER BY h.created_at DESC
           LIMIT 6`
    )
    .all(...(restaurantIdParam ? [user.id, restaurantIdParam] : [user.id]));

  const unreadCountRow = (await db
    .prepare(
      "SELECT COUNT(*) as c FROM notifications WHERE user_id = ? AND is_read = 0"
    )
    .get(user.id)) as { c: number | string } | undefined;

  return ok({
    summary,
    restaurants,
    recentOrders,
    recentActivity,
    unreadNotifications: Number(unreadCountRow?.c || 0),
  });
}
