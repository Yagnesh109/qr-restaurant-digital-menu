import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { getCurrentUser } from "@/lib/auth";

const updateOrderSchema = z.object({
  status: z.enum(["pending", "preparing", "ready", "served", "cancelled"]).optional(),
  tableNumber: z.string().trim().min(1).max(40).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return fail("Unauthorized", 401);
    }

    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateOrderSchema.safeParse(body);
    if (!parsed.success) {
      return fail("Invalid update payload", 400, parsed.error.flatten());
    }

    const db = getDb();
    const existing = await db
      .prepare(
        `SELECT o.id, o.restaurant_id, r.owner_id
         FROM orders o
         JOIN restaurants r ON r.id = o.restaurant_id
         WHERE o.id = ?`
      )
      .get<{ id: string; restaurant_id: string; owner_id: string }>(id);

    if (!existing) {
      return fail("Order not found", 404);
    }

    if (user.role !== "admin" && existing.owner_id !== user.id) {
      return fail("Forbidden", 403);
    }

    const updates: string[] = ["updated_at = datetime('now')"];
    const params: unknown[] = [];

    if (parsed.data.status !== undefined) {
      updates.push("status = ?");
      params.push(parsed.data.status);
    }

    if (parsed.data.tableNumber !== undefined) {
      updates.push("table_number = ?");
      params.push(parsed.data.tableNumber);
    }

    params.push(id);

    await db
      .prepare(`UPDATE orders SET ${updates.join(", ")} WHERE id = ?`)
      .run(...params);

    const updated = await db
      .prepare("SELECT * FROM orders WHERE id = ?")
      .get(id);

    return ok({ order: updated });
  } catch (err) {
    console.error("PATCH /api/orders/[id] error:", err);
    return fail("Failed to update order", 500);
  }
}
