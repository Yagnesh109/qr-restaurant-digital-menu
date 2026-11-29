import { NextRequest } from "next/server";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { writeRestaurantStatusHistory } from "@/lib/audit";
import { assertRestaurantOwnership, getCurrentUser } from "@/lib/auth";
import { queueNotification } from "@/lib/notifications";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  if (!user.verified) {
    return fail("Verify your account before submitting.", 403);
  }
  const { id } = await params;

  const restaurant = await assertRestaurantOwnership(id, user.id);
  if (!restaurant) return fail("Restaurant not found.", 404);

  if (
    restaurant.status !== "changes_required" &&
    restaurant.status !== "pending"
  ) {
    return fail(
      `Cannot resubmit restaurant when status is "${restaurant.status}".`,
      400
    );
  }

  if (
    !restaurant.name ||
    !restaurant.address ||
    !restaurant.contact_phone ||
    !restaurant.contact_email
  ) {
    return fail("Complete all required profile fields before submitting.", 400);
  }

  const db = getDb();
  await db.prepare(
    "UPDATE restaurants SET status = 'pending', updated_at = datetime('now') WHERE id = ?"
  ).run(restaurant.id);

  await writeRestaurantStatusHistory({
    restaurantId: restaurant.id,
    fromStatus: restaurant.status,
    toStatus: "pending",
    actorId: user.id,
    reason: "Resubmitted by owner after updates",
  });

  await queueNotification({
    userId: user.id,
    channel: "email",
    recipient: user.email,
    subject: `Resubmission received for ${restaurant.name}`,
    body: `Your updated restaurant profile for "${restaurant.name}" is back in the admin review queue.`,
  });

  const updated = await assertRestaurantOwnership(restaurant.id, user.id);
  return ok({ restaurant: updated });
}
