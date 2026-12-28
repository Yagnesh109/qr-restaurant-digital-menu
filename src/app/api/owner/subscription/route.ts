import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { getCurrentUser } from "@/lib/auth";
import { ensureOwnerExtensions } from "@/lib/owner-db";
import { ensureSubscriptionColumn, isSubscriptionActive } from "@/lib/subscription";

export async function GET() {
  await ensureSubscriptionColumn();
  await ensureOwnerExtensions();

  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);

  const db = getDb();
  const restaurants = (await db
    .prepare(
      `SELECT r.id, r.name, r.slug, r.status, r.subscription_active, r.created_at,
        (SELECT COUNT(*) FROM menus m WHERE m.restaurant_id = r.id) as menu_count,
        (SELECT COUNT(*) FROM menus m WHERE m.restaurant_id = r.id AND m.status = 'published') as published_menu_count,
        (SELECT COUNT(*) FROM items i INNER JOIN categories c ON c.id = i.category_id INNER JOIN menus m ON m.id = c.menu_id WHERE m.restaurant_id = r.id) as item_count,
        (SELECT COUNT(*) FROM qr_codes q WHERE q.restaurant_id = r.id) as qr_count,
        (SELECT COUNT(*) FROM orders o WHERE o.restaurant_id = r.id) as order_count,
        (SELECT COUNT(*) FROM scan_events s WHERE s.restaurant_id = r.id) as scan_count
       FROM restaurants r
       WHERE r.owner_id = ? AND r.deleted_at IS NULL
       ORDER BY r.created_at DESC`
    )
    .all(user.id)) as Array<Record<string, unknown>>;

  const formatted: Array<Record<string, unknown> & { subscription_active: boolean }> =
    restaurants.map((r) => ({
      ...r,
      subscription_active: isSubscriptionActive(
        r as { subscription_active?: number | boolean | null }
      ),
    }));

  const totals = {
    restaurants: formatted.length,
    activeSubscriptions: formatted.filter((r) => r.subscription_active).length,
    pausedSubscriptions: formatted.filter((r) => !r.subscription_active).length,
    menus: formatted.reduce((s, r) => s + Number(r.menu_count || 0), 0),
    publishedMenus: formatted.reduce(
      (s, r) => s + Number(r.published_menu_count || 0),
      0
    ),
    items: formatted.reduce((s, r) => s + Number(r.item_count || 0), 0),
    qrCodes: formatted.reduce((s, r) => s + Number(r.qr_count || 0), 0),
    orders: formatted.reduce((s, r) => s + Number(r.order_count || 0), 0),
    scans: formatted.reduce((s, r) => s + Number(r.scan_count || 0), 0),
  };

  return ok({
    billingIntegrated: false,
    planLabel: "Managed Account (No billing gateway connected)",
    totals,
    restaurants: formatted,
  });
}
