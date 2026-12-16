import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentAdmin } from "@/lib/auth";
import { menuCache } from "@/lib/cache";
import { queueNotification } from "@/lib/notifications";
import { ensureSubscriptionColumn } from "@/lib/subscription";
import type { RestaurantRecord } from "@/types/menu";

const subscriptionSchema = z.object({
  active: z.boolean(),
});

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
  const parsed = subscriptionSchema.safeParse(body);
  if (!parsed.success) {
    return fail("Invalid subscription payload.", 400);
  }

  await ensureSubscriptionColumn();
  const db = getDb();
  const restaurant = (await db
    .prepare("SELECT * FROM restaurants WHERE id = ? AND deleted_at IS NULL")
    .get(id)) as RestaurantRecord | undefined;

  if (!restaurant) {
    return fail("Restaurant not found.", 404);
  }

  const nextValue = parsed.data.active ? 1 : 0;
  await db
    .prepare(
      `UPDATE restaurants
       SET subscription_active = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(nextValue, restaurant.id);

  await writeAuditLog({
    actorId: admin.id,
    actorEmail: admin.email,
    action: parsed.data.active
      ? "restaurant.subscription_enabled"
      : "restaurant.subscription_disabled",
    targetType: "restaurant",
    targetId: restaurant.id,
    reason: parsed.data.active
      ? "Subscription enabled by admin"
      : "Subscription disabled by admin",
    metadata: { subscriptionActive: parsed.data.active },
  });

  menuCache.invalidateRestaurant(restaurant.slug, restaurant.short_code);

  const owner = (await db
    .prepare("SELECT id, email FROM users WHERE id = ?")
    .get(restaurant.owner_id)) as { id: string; email: string } | undefined;

  if (owner) {
    await queueNotification({
      userId: owner.id,
      channel: "email",
      recipient: owner.email,
      subject: `Subscription ${parsed.data.active ? "activated" : "disabled"}: ${restaurant.name}`,
      body: parsed.data.active
        ? `Your subscription for "${restaurant.name}" has been activated. Full system access and public QR menus are now enabled.`
        : `Your subscription for "${restaurant.name}" has been disabled by the administrator. System access and public QR menus are currently paused.`,
    });
  }

  const updated = await db
    .prepare("SELECT * FROM restaurants WHERE id = ?")
    .get(restaurant.id);

  return ok({ restaurant: updated });
}
