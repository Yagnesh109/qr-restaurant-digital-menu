import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { writeAuditLog, writeRestaurantStatusHistory } from "@/lib/audit";
import { getCurrentAdmin } from "@/lib/auth";
import { menuCache } from "@/lib/cache";
import { queueNotification } from "@/lib/notifications";
import type { RestaurantRecord, RestaurantStatus } from "@/types/menu";

const decisionSchema = z.object({
  decision: z.enum([
    "approve",
    "reject",
    "request_changes",
    "suspend",
    "reinstate",
  ]),
  reason: z.string().trim().optional(),
});

const DECISION_TO_STATUS: Record<string, RestaurantStatus> = {
  approve: "approved",
  reject: "rejected",
  request_changes: "changes_required",
  suspend: "suspended",
  reinstate: "approved",
};

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }
  const { id } = await params;

  const body = await req.json();
  const parsed = decisionSchema.safeParse(body);
  if (!parsed.success) {
    return fail("Invalid admin decision payload.", 400);
  }

  const { decision, reason } = parsed.data;
  // FR-AD-05: Reason is mandatory for reject, request_changes, and suspend
  if (
    (decision === "reject" ||
      decision === "request_changes" ||
      decision === "suspend") &&
    (!reason || reason.length < 3)
  ) {
    return fail(
      "A clear reason is mandatory when rejecting, requesting changes, or suspending.",
      400
    );
  }

  const db = getDb();
  const restaurant = (await db
    .prepare("SELECT * FROM restaurants WHERE id = ? AND deleted_at IS NULL")
    .get(id)) as RestaurantRecord | undefined;
  if (!restaurant) return fail("Restaurant not found.", 404);

  const owner = (await db
    .prepare("SELECT id, email, phone FROM users WHERE id = ?")
    .get(restaurant.owner_id)) as { id: string; email: string; phone: string } | undefined;

  const nextStatus = DECISION_TO_STATUS[decision];
  const noteText =
    reason ||
    (decision === "approve"
      ? "Application approved. Menu builder unlocked."
      : "Account reinstated.");

  await db.prepare(
    `UPDATE restaurants
     SET status = ?, review_notes = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(nextStatus, noteText, restaurant.id);

  await writeRestaurantStatusHistory({
    restaurantId: restaurant.id,
    fromStatus: restaurant.status,
    toStatus: nextStatus,
    actorId: admin.id,
    reason: noteText,
  });

  await writeAuditLog({
    actorId: admin.id,
    actorEmail: admin.email,
    action: `restaurant.${decision}`,
    targetType: "restaurant",
    targetId: restaurant.id,
    reason: noteText,
    metadata: { fromStatus: restaurant.status, toStatus: nextStatus },
  });

  // FR-PM-04 & BR-4: Invalidate public menu cache immediately
  menuCache.invalidateRestaurant(restaurant.slug, restaurant.short_code);

  // FR-NT-03 & 18.2: Notify owner on every decision
  if (owner) {
    await queueNotification({
      userId: owner.id,
      channel: "email",
      recipient: owner.email,
      subject: `Restaurant status update: ${restaurant.name} (${nextStatus.replace("_", " ")})`,
      body: `Status for "${restaurant.name}" changed from ${restaurant.status} to ${nextStatus}. Reason: ${noteText}`,
    });
  }

  const updated = await db
    .prepare("SELECT * FROM restaurants WHERE id = ?")
    .get(restaurant.id);
  return ok({ restaurant: updated });
}
