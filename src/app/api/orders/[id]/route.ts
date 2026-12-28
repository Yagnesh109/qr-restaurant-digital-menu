import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { getCurrentUser } from "@/lib/auth";
import { ensureOwnerExtensions } from "@/lib/owner-db";
import type { OrderStatus, OrderStatusHistoryEntry } from "@/types/menu";

const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["preparing", "ready", "cancelled"],
  preparing: ["ready", "served", "cancelled"],
  ready: ["served", "cancelled"],
  served: [],
  cancelled: [],
};

const updateOrderSchema = z.object({
  status: z.enum(["pending", "preparing", "ready", "served", "cancelled"]).optional(),
  tableNumber: z.string().trim().min(1).max(40).optional(),
  cancelReason: z.string().trim().max(300).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureOwnerExtensions();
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
        `SELECT o.id, o.restaurant_id, o.status, o.status_history_json, o.created_at, r.owner_id
         FROM orders o
         JOIN restaurants r ON r.id = o.restaurant_id
         WHERE o.id = ?`
      )
      .get<{
        id: string;
        restaurant_id: string;
        status: OrderStatus;
        status_history_json: string | null;
        created_at: string;
        owner_id: string;
      }>(id);

    if (!existing) {
      return fail("Order not found", 404);
    }

    if (user.role !== "admin" && existing.owner_id !== user.id) {
      return fail("Forbidden", 403);
    }

    const updates: string[] = ["updated_at = datetime('now')"];
    const params: unknown[] = [];

    if (parsed.data.status !== undefined) {
      const targetStatus = parsed.data.status;
      if (targetStatus === existing.status) {
        return fail(`Order is already marked as ${existing.status}.`, 409);
      }

      const allowed = VALID_TRANSITIONS[existing.status] || [];
      if (!allowed.includes(targetStatus)) {
        return fail(
          `Cannot transition order from "${existing.status}" to "${targetStatus}".`,
          400
        );
      }

      let history: OrderStatusHistoryEntry[] = [];
      if (existing.status_history_json) {
        try {
          history = JSON.parse(existing.status_history_json) as OrderStatusHistoryEntry[];
        } catch {
          history = [];
        }
      }
      if (history.length === 0) {
        history.push({
          status: existing.status,
          at: existing.created_at,
          actor: "customer",
        });
      }
      history.push({
        status: targetStatus,
        at: new Date().toISOString(),
        reason: targetStatus === "cancelled" ? parsed.data.cancelReason || null : null,
        actor: user.name || user.email,
      });

      updates.push("status = ?");
      params.push(targetStatus);
      updates.push("status_history_json = ?");
      params.push(JSON.stringify(history));

      if (targetStatus === "cancelled") {
        updates.push("cancel_reason = ?");
        params.push(parsed.data.cancelReason?.trim() || null);
      }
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
