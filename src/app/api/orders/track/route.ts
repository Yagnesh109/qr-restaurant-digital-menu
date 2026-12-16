import { NextRequest } from "next/server";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const idsParam = searchParams.get("ids") || "";
    const ids = idsParam
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20);

    if (ids.length === 0) {
      return ok({ orders: [] });
    }

    const db = getDb();
    const placeholders = ids.map(() => "?").join(", ");
    const orders = await db
      .prepare(
        `SELECT id, order_code, restaurant_id, table_number, customer_name, status, total_amount, customer_notes, created_at
         FROM orders
         WHERE id IN (${placeholders})
         ORDER BY created_at DESC`
      )
      .all<Record<string, unknown>>(...ids);

    const enriched = await Promise.all(
      orders.map(async (order) => {
        const items = await db
          .prepare(
            "SELECT id, item_name, quantity, unit_price FROM order_items WHERE order_id = ?"
          )
          .all(order.id);
        return { ...order, items };
      })
    );

    return ok({ orders: enriched });
  } catch (err) {
    console.error("GET /api/orders/track error:", err);
    return fail("Failed to fetch orders", 500);
  }
}
