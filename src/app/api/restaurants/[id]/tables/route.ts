import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { assertRestaurantOwnership, getCurrentUser } from "@/lib/auth";
import { ensureOwnerExtensions } from "@/lib/owner-db";

const createTableSchema = z.object({
  table_label: z.string().trim().min(1, "Table label is required.").max(24),
  capacity: z.number().int().min(1).max(40).default(4),
  zone: z.string().trim().max(40).nullable().optional(),
  qr_code_id: z.string().nullable().optional(),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  await ensureOwnerExtensions();
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const restaurant = await assertRestaurantOwnership(id, user.id);
  if (!restaurant) return fail("Restaurant not found.", 404);

  const db = getDb();
  const tables = await db
    .prepare(
      `SELECT t.*,
        q.url as qr_url,
        q.is_active as qr_is_active,
        (SELECT COUNT(*) FROM orders o
         WHERE o.restaurant_id = t.restaurant_id
           AND LOWER(o.table_number) = LOWER(t.table_label)
           AND o.status IN ('pending', 'preparing', 'ready')) as active_order_count,
        (SELECT COALESCE(SUM(o.total_amount), 0) FROM orders o
         WHERE o.restaurant_id = t.restaurant_id
           AND LOWER(o.table_number) = LOWER(t.table_label)
           AND o.status IN ('pending', 'preparing', 'ready')) as active_order_total
       FROM restaurant_tables t
       LEFT JOIN qr_codes q ON q.id = t.qr_code_id
       WHERE t.restaurant_id = ?
       ORDER BY t.table_label ASC`
    )
    .all(restaurant.id);

  return ok({ tables });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  await ensureOwnerExtensions();
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const restaurant = await assertRestaurantOwnership(id, user.id);
  if (!restaurant) return fail("Restaurant not found.", 404);

  const body = await req.json();
  const parsed = createTableSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Invalid table input.", 400);
  }

  const db = getDb();
  const dup = await db
    .prepare(
      "SELECT id FROM restaurant_tables WHERE restaurant_id = ? AND LOWER(table_label) = LOWER(?)"
    )
    .get(restaurant.id, parsed.data.table_label);
  if (dup) {
    return fail(
      `Table "${parsed.data.table_label}" already exists in this restaurant.`,
      409
    );
  }

  let verifiedQrId: string | null = null;
  if (parsed.data.qr_code_id) {
    const qr = await db
      .prepare("SELECT id FROM qr_codes WHERE id = ? AND restaurant_id = ?")
      .get<{ id: string }>(parsed.data.qr_code_id, restaurant.id);
    if (!qr) return fail("Selected QR code does not belong to this restaurant.", 400);
    verifiedQrId = qr.id;
  }

  const tableId = crypto.randomUUID();
  await db
    .prepare(
      `INSERT INTO restaurant_tables (id, restaurant_id, table_label, capacity, zone, qr_code_id)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      tableId,
      restaurant.id,
      parsed.data.table_label,
      parsed.data.capacity,
      parsed.data.zone || null,
      verifiedQrId
    );

  const created = await db
    .prepare("SELECT * FROM restaurant_tables WHERE id = ?")
    .get(tableId);
  return ok({ table: created }, 201);
}
