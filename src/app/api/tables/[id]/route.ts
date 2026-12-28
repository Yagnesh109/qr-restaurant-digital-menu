import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { assertRestaurantOwnership, getCurrentUser } from "@/lib/auth";
import { ensureOwnerExtensions } from "@/lib/owner-db";

const patchTableSchema = z.object({
  table_label: z.string().trim().min(1).max(24).optional(),
  capacity: z.number().int().min(1).max(40).optional(),
  zone: z.string().trim().max(40).nullable().optional(),
  qr_code_id: z.string().nullable().optional(),
});

async function assertTableOwnership(tableId: string, ownerId: string) {
  const db = getDb();
  const table = await db
    .prepare("SELECT * FROM restaurant_tables WHERE id = ?")
    .get<{
      id: string;
      restaurant_id: string;
      table_label: string;
      capacity: number;
      zone: string | null;
      qr_code_id: string | null;
    }>(tableId);
  if (!table) return null;
  const restaurant = await assertRestaurantOwnership(table.restaurant_id, ownerId);
  if (!restaurant) return null;
  return { table, restaurant };
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  await ensureOwnerExtensions();
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const owned = await assertTableOwnership(id, user.id);
  if (!owned) return fail("Table not found.", 404);

  const body = await req.json();
  const parsed = patchTableSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Invalid table update.", 400);
  }

  const db = getDb();
  const nextLabel = parsed.data.table_label ?? owned.table.table_label;
  if (
    parsed.data.table_label &&
    parsed.data.table_label.toLowerCase() !== owned.table.table_label.toLowerCase()
  ) {
    const dup = await db
      .prepare(
        "SELECT id FROM restaurant_tables WHERE restaurant_id = ? AND LOWER(table_label) = LOWER(?) AND id != ?"
      )
      .get(owned.restaurant.id, nextLabel, owned.table.id);
    if (dup) {
      return fail(
        `Table "${nextLabel}" already exists in this restaurant.`,
        409
      );
    }
  }

  let nextQrId = owned.table.qr_code_id;
  if (parsed.data.qr_code_id !== undefined) {
    if (parsed.data.qr_code_id === null || parsed.data.qr_code_id === "") {
      nextQrId = null;
    } else {
      const qr = await db
        .prepare("SELECT id FROM qr_codes WHERE id = ? AND restaurant_id = ?")
        .get<{ id: string }>(parsed.data.qr_code_id, owned.restaurant.id);
      if (!qr) return fail("QR code does not belong to this restaurant.", 400);
      nextQrId = qr.id;
    }
  }

  await db
    .prepare(
      `UPDATE restaurant_tables
       SET table_label = ?, capacity = ?, zone = ?, qr_code_id = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(
      nextLabel,
      parsed.data.capacity ?? owned.table.capacity,
      parsed.data.zone !== undefined ? parsed.data.zone : owned.table.zone,
      nextQrId,
      owned.table.id
    );

  const updated = await db
    .prepare("SELECT * FROM restaurant_tables WHERE id = ?")
    .get(owned.table.id);
  return ok({ table: updated });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  await ensureOwnerExtensions();
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const owned = await assertTableOwnership(id, user.id);
  if (!owned) return fail("Table not found.", 404);

  const db = getDb();
  await db.prepare("DELETE FROM restaurant_tables WHERE id = ?").run(owned.table.id);
  return ok({ message: "Table deleted." });
}
