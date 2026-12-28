import { NextRequest } from "next/server";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { assertRestaurantOwnership, getCurrentUser } from "@/lib/auth";
import { ensureOwnerExtensions } from "@/lib/owner-db";

export async function GET(req: NextRequest) {
  await ensureOwnerExtensions();
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);

  const restaurantId = req.nextUrl.searchParams.get("restaurantId");
  if (!restaurantId) {
    return fail("restaurantId query parameter is required.", 400);
  }

  const restaurant = await assertRestaurantOwnership(restaurantId, user.id);
  if (!restaurant) return fail("Restaurant not found.", 404);

  const fromParam = req.nextUrl.searchParams.get("from");
  const toParam = req.nextUrl.searchParams.get("to");
  const daysParam = Number(req.nextUrl.searchParams.get("days") || "30");
  const days =
    Number.isFinite(daysParam) && daysParam > 0 && daysParam <= 365
      ? daysParam
      : 30;

  let startIso: string;
  let endIso: string;

  if (fromParam && /^\d{4}-\d{2}-\d{2}/.test(fromParam)) {
    startIso = fromParam.slice(0, 10);
  } else {
    const start = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    startIso = start.toISOString().slice(0, 10);
  }

  if (toParam && /^\d{4}-\d{2}-\d{2}/.test(toParam)) {
    endIso = `${toParam.slice(0, 10)}T23:59:59.999Z`;
  } else {
    endIso = `${new Date().toISOString().slice(0, 10)}T23:59:59.999Z`;
  }

  const db = getDb();

  // Fetch scan events in date range (strictly scoped to this restaurant)
  const scanEvents = (await db
    .prepare(
      `SELECT qr_code_id, table_label, scanned_at, device_type
       FROM scan_events
       WHERE restaurant_id = ? AND scanned_at >= ? AND scanned_at <= ?`
    )
    .all(restaurant.id, startIso, endIso)) as Array<{
    qr_code_id: string;
    table_label: string | null;
    scanned_at: string;
    device_type: string;
  }>;

  const scansByDayMap = new Map<string, number>();
  const scansByDeviceMap = new Map<string, number>();
  const scansByTableMap = new Map<string, number>();
  const peakHoursMap = new Map<string, number>();

  for (const s of scanEvents) {
    const day = String(s.scanned_at).slice(0, 10);
    scansByDayMap.set(day, (scansByDayMap.get(day) || 0) + 1);
    const dev = s.device_type || "other";
    scansByDeviceMap.set(dev, (scansByDeviceMap.get(dev) || 0) + 1);
    const lbl = s.table_label || "Main Menu QR";
    scansByTableMap.set(lbl, (scansByTableMap.get(lbl) || 0) + 1);
    const hourMatch = String(s.scanned_at).match(/(?:T|\s)(\d{2}):/);
    const hour = hourMatch ? hourMatch[1] : "00";
    peakHoursMap.set(hour, (peakHoursMap.get(hour) || 0) + 1);
  }

  // Fetch orders in date range (strictly scoped to this restaurant)
  const orders = (await db
    .prepare(
      `SELECT id, status, total_amount, created_at
       FROM orders
       WHERE restaurant_id = ? AND created_at >= ? AND created_at <= ?`
    )
    .all(restaurant.id, startIso, endIso)) as Array<{
    id: string;
    status: string;
    total_amount: number;
    created_at: string;
  }>;

  const nonCancelledOrders = orders.filter((o) => o.status !== "cancelled");
  const totalOrders = orders.length;
  const completedOrActiveOrders = nonCancelledOrders.length;
  const cancelledOrders = totalOrders - completedOrActiveOrders;
  const recordedOrderTotal = nonCancelledOrders.reduce(
    (sum, o) => sum + Number(o.total_amount || 0),
    0
  );
  const averageOrderValue =
    completedOrActiveOrders > 0
      ? Math.round(recordedOrderTotal / completedOrActiveOrders)
      : 0;

  const ordersByDayMap = new Map<string, { count: number; total: number }>();
  for (const o of nonCancelledOrders) {
    const day = String(o.created_at).slice(0, 10);
    const prev = ordersByDayMap.get(day) || { count: 0, total: 0 };
    ordersByDayMap.set(day, {
      count: prev.count + 1,
      total: prev.total + Number(o.total_amount || 0),
    });
  }

  const statusBreakdownMap = new Map<string, number>();
  for (const o of orders) {
    statusBreakdownMap.set(o.status, (statusBreakdownMap.get(o.status) || 0) + 1);
  }

  // Popular items (excluding cancelled orders)
  const itemRows = (await db
    .prepare(
      `SELECT oi.item_id, oi.item_name, oi.quantity, oi.unit_price, i.image_url
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       LEFT JOIN items i ON i.id = oi.item_id
       WHERE o.restaurant_id = ?
         AND o.status != 'cancelled'
         AND o.created_at >= ?
         AND o.created_at <= ?`
    )
    .all(restaurant.id, startIso, endIso)) as Array<{
    item_id: string | null;
    item_name: string;
    quantity: number;
    unit_price: number;
    image_url: string | null;
  }>;

  const popularMap = new Map<
    string,
    {
      itemId: string | null;
      itemName: string;
      imageUrl: string | null;
      quantityOrdered: number;
      orderValueContribution: number;
    }
  >();

  for (const row of itemRows) {
    const key = row.item_id || row.item_name.toLowerCase();
    const prev = popularMap.get(key) || {
      itemId: row.item_id,
      itemName: row.item_name,
      imageUrl: row.image_url || null,
      quantityOrdered: 0,
      orderValueContribution: 0,
    };
    prev.quantityOrdered += Number(row.quantity || 0);
    prev.orderValueContribution +=
      Number(row.quantity || 0) * Number(row.unit_price || 0);
    if (!prev.imageUrl && row.image_url) prev.imageUrl = row.image_url;
    popularMap.set(key, prev);
  }

  const popularItems = Array.from(popularMap.values()).sort(
    (a, b) => b.quantityOrdered - a.quantityOrdered
  );

  return ok({
    restaurantId: restaurant.id,
    restaurantName: restaurant.name,
    currency: restaurant.currency,
    range: {
      days,
      from: startIso,
      to: endIso.slice(0, 10),
    },
    scans: {
      totalScans: scanEvents.length,
      scansByDay: Array.from(scansByDayMap.entries())
        .map(([day, count]) => ({ day, count }))
        .sort((a, b) => a.day.localeCompare(b.day)),
      scansByDevice: Array.from(scansByDeviceMap.entries()).map(
        ([device, count]) => ({ device, count })
      ),
      scansByTable: Array.from(scansByTableMap.entries())
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count),
      peakHours: Array.from(peakHoursMap.entries())
        .map(([hour, count]) => ({ hour, count }))
        .sort((a, b) => a.hour.localeCompare(b.hour)),
    },
    orders: {
      totalOrders,
      activeOrServedOrders: completedOrActiveOrders,
      cancelledOrders,
      recordedOrderTotal,
      averageOrderValue,
      ordersByDay: Array.from(ordersByDayMap.entries())
        .map(([day, data]) => ({ day, count: data.count, total: data.total }))
        .sort((a, b) => a.day.localeCompare(b.day)),
      statusBreakdown: Array.from(statusBreakdownMap.entries()).map(
        ([status, count]) => ({ status, count })
      ),
    },
    popularItems,
    notes: {
      revenueDisclaimer:
        "Order totals reflect recorded order values (excluding cancelled orders), not settled payment revenue. No payment gateway is connected.",
      scanDisclaimer:
        "Scan counts represent total recorded QR scan events and are not unique visitors.",
    },
  });
}
