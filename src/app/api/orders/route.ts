import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { getCurrentUser } from "@/lib/auth";
import { ensureSubscriptionColumn, isSubscriptionActive } from "@/lib/subscription";
import { ensureOwnerExtensions } from "@/lib/owner-db";

const createOrderSchema = z.object({
  restaurantId: z.string().min(1),
  menuId: z.string().optional().nullable(),
  tableNumber: z.string().trim().min(1, "Table number is required").max(40),
  customerName: z.string().trim().min(1, "Customer name is required").max(80),
  tableConfirmed: z.boolean().default(true),
  customerNotes: z.string().max(500).optional().nullable(),
  items: z
    .array(
      z.object({
        itemId: z.string().min(1),
        quantity: z.number().int().min(1).max(99),
        notes: z.string().max(250).optional().nullable(),
      })
    )
    .min(1, "At least one item is required"),
});

const ORDER_CODE_CHARS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

function generateOrderCode(): string {
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += ORDER_CODE_CHARS[crypto.randomInt(0, ORDER_CODE_CHARS.length)];
  }
  return `ORD-${code}`;
}

let ordersTablesEnsured = false;

async function ensureOrdersTables() {
  if (ordersTablesEnsured) return;
  const db = getDb();
  if (db.isPostgres) {
    await db.exec(`
      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        order_code TEXT,
        restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
        menu_id TEXT REFERENCES menus(id) ON DELETE SET NULL,
        table_number TEXT NOT NULL,
        customer_name TEXT,
        table_confirmed INTEGER NOT NULL DEFAULT 1,
        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'preparing', 'ready', 'served', 'cancelled')),
        total_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
        customer_notes TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      ALTER TABLE orders ADD COLUMN IF NOT EXISTS order_code TEXT;
      ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_name TEXT;
      CREATE TABLE IF NOT EXISTS order_items (
        id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        item_id TEXT REFERENCES items(id) ON DELETE SET NULL,
        item_name TEXT NOT NULL,
        quantity INTEGER NOT NULL CHECK (quantity > 0),
        unit_price DOUBLE PRECISION NOT NULL,
        notes TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_orders_restaurant ON orders(restaurant_id, created_at DESC);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_order_code ON orders(order_code) WHERE order_code IS NOT NULL;
      CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
    `);
  } else {
    for (const stmt of [
      "ALTER TABLE orders ADD COLUMN order_code TEXT",
      "ALTER TABLE orders ADD COLUMN customer_name TEXT",
    ]) {
      try {
        await db.exec(stmt);
      } catch {
        // Column already exists
      }
    }
  }
  ordersTablesEnsured = true;
}

export async function POST(req: NextRequest) {
  try {
    await ensureOrdersTables();
    const body = await req.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return fail("Invalid order payload", 400, parsed.error.flatten());
    }

    const {
      restaurantId,
      menuId,
      tableNumber,
      customerName,
      tableConfirmed,
      customerNotes,
      items,
    } = parsed.data;

    await ensureSubscriptionColumn();
    const db = getDb();
    const restaurant = await db
      .prepare(
        "SELECT id, status, subscription_active FROM restaurants WHERE id = ? AND deleted_at IS NULL"
      )
      .get<{ id: string; status: string; subscription_active?: number | boolean }>(
        restaurantId
      );

    if (!restaurant) {
      return fail("Restaurant not found", 404);
    }

    if (restaurant.status !== "approved" || !isSubscriptionActive(restaurant)) {
      return fail(
        "This restaurant is currently unavailable for ordering.",
        403
      );
    }

    // Fetch authoritative item prices & names from DB
    const resolvedItems: Array<{
      itemId: string;
      itemName: string;
      quantity: number;
      unitPrice: number;
      notes: string | null;
    }> = [];

    let totalAmount = 0;

    for (const entry of items) {
      const dbItem = await db
        .prepare(
          `SELECT i.id, i.name, i.price, i.is_available
           FROM items i
           JOIN categories c ON c.id = i.category_id
           JOIN menus m ON m.id = c.menu_id
           WHERE i.id = ? AND m.restaurant_id = ?`
        )
        .get<{ id: string; name: string; price: number; is_available: number | boolean }>(
          entry.itemId,
          restaurantId
        );

      if (!dbItem) {
        return fail(`Menu item not found: ${entry.itemId}`, 400);
      }

      if (dbItem.is_available === 0 || dbItem.is_available === false) {
        return fail(`Item "${dbItem.name}" is currently unavailable`, 400);
      }

      const unitPrice = Number(dbItem.price);
      totalAmount += unitPrice * entry.quantity;
      resolvedItems.push({
        itemId: dbItem.id,
        itemName: dbItem.name,
        quantity: entry.quantity,
        unitPrice,
        notes: entry.notes?.trim() || null,
      });
    }

    const orderId = crypto.randomUUID();
    let orderCode = generateOrderCode();
    for (let attempt = 0; attempt < 5; attempt++) {
      const existing = await db
        .prepare("SELECT id FROM orders WHERE order_code = ?")
        .get(orderCode);
      if (!existing) break;
      orderCode = generateOrderCode();
    }

    await db
      .prepare(
        `INSERT INTO orders (id, order_code, restaurant_id, menu_id, table_number, customer_name, table_confirmed, status, total_amount, customer_notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
      )
      .run(
        orderId,
        orderCode,
        restaurantId,
        menuId || null,
        tableNumber,
        customerName,
        tableConfirmed ? 1 : 0,
        Number(totalAmount.toFixed(2)),
        customerNotes?.trim() || null
      );

    for (const item of resolvedItems) {
      await db
        .prepare(
          `INSERT INTO order_items (id, order_id, item_id, item_name, quantity, unit_price, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          crypto.randomUUID(),
          orderId,
          item.itemId,
          item.itemName,
          item.quantity,
          item.unitPrice,
          item.notes
        );
    }

    const created = await db
      .prepare("SELECT * FROM orders WHERE id = ?")
      .get(orderId);

    return ok({ order: created, items: resolvedItems }, 201);
  } catch (err) {
    console.error("POST /api/orders error:", err);
    return fail("Failed to place order", 500);
  }
}

export async function GET(req: NextRequest) {
  try {
    await ensureOrdersTables();
    const user = await getCurrentUser();
    if (!user) {
      return fail("Unauthorized", 401);
    }

    const { searchParams } = new URL(req.url);
    const restaurantId = searchParams.get("restaurantId");
    const status = searchParams.get("status");
    const scope = searchParams.get("scope"); // "live" | "history" | null
    const dateFrom = searchParams.get("dateFrom");
    const dateTo = searchParams.get("dateTo");
    const search = searchParams.get("search")?.trim();
    const tableFilter = searchParams.get("table")?.trim();
    const format = searchParams.get("format");

    await ensureOwnerExtensions();
    const db = getDb();
    const params: unknown[] = [];
    const conditions: string[] = [];

    if (user.role !== "admin") {
      conditions.push("r.owner_id = ?");
      params.push(user.id);
    }

    if (restaurantId) {
      conditions.push("o.restaurant_id = ?");
      params.push(restaurantId);
    }

    if (status && status !== "all") {
      conditions.push("o.status = ?");
      params.push(status);
    } else if (scope === "live") {
      conditions.push("o.status IN ('pending', 'preparing', 'ready', 'served', 'cancelled')");
    }

    if (dateFrom) {
      conditions.push("o.created_at >= ?");
      params.push(dateFrom);
    }

    if (dateTo) {
      // Include the entire end day if YYYY-MM-DD
      const endValue = dateTo.length === 10 ? `${dateTo}T23:59:59.999Z` : dateTo;
      conditions.push("o.created_at <= ?");
      params.push(endValue);
    }

    if (tableFilter) {
      conditions.push("LOWER(o.table_number) = LOWER(?)");
      params.push(tableFilter);
    }

    if (search) {
      const pattern = `%${search.toLowerCase()}%`;
      conditions.push(
        "(LOWER(COALESCE(o.order_code, '')) LIKE ? OR LOWER(o.id) LIKE ? OR LOWER(o.table_number) LIKE ? OR LOWER(COALESCE(o.customer_name, '')) LIKE ?)"
      );
      params.push(pattern, pattern, pattern, pattern);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const rowLimit = scope === "history" ? 500 : 100;

    const orders = await db
      .prepare(
        `SELECT o.*, r.name AS restaurant_name, r.currency
         FROM orders o
         JOIN restaurants r ON r.id = o.restaurant_id
         ${whereClause}
         ORDER BY o.created_at DESC
         LIMIT ${rowLimit}`
      )
      .all<Record<string, unknown>>(...params);

    const enriched = await Promise.all(
      orders.map(async (order) => {
        const items = await db
          .prepare("SELECT * FROM order_items WHERE order_id = ?")
          .all(order.id);
        return { ...order, items };
      })
    );

    if (format === "csv") {
      const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const header = [
        "Order Code",
        "Restaurant",
        "Table",
        "Customer",
        "Status",
        "Total (Major Units)",
        "Currency",
        "Items",
        "Cancel Reason",
        "Created At",
      ].join(",");
      const rows = enriched.map((o: Record<string, unknown>) => {
        const itemSummary = ((o.items as Array<{ quantity: number; item_name: string }>) || [])
          .map((i) => `${i.quantity}x ${i.item_name}`)
          .join("; ");
        return [
          escape(o.order_code || String(o.id).slice(0, 8)),
          escape(o.restaurant_name),
          escape(o.table_number),
          escape(o.customer_name || ""),
          escape(o.status),
          escape((Number(o.total_amount || 0) / 100).toFixed(2)),
          escape(o.currency || "INR"),
          escape(itemSummary),
          escape(o.cancel_reason || ""),
          escape(o.created_at),
        ].join(",");
      });
      return new Response([header, ...rows].join("\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="orders-history.csv"`,
        },
      });
    }

    return ok({ orders: enriched });
  } catch (err) {
    console.error("GET /api/orders error:", err);
    return fail("Failed to fetch orders", 500);
  }
}
