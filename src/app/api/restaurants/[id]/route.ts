import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { writeAuditLog, writeRestaurantStatusHistory } from "@/lib/audit";
import { assertRestaurantOwnership, getCurrentUser } from "@/lib/auth";
import { menuCache } from "@/lib/cache";
import { syncPublishedRestaurantMenus } from "@/lib/menu-service";
import { sanitizeImageUrl, slugifyRestaurantName } from "@/lib/validation";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const restaurant = await assertRestaurantOwnership(id, user.id);
  if (!restaurant) return fail("Restaurant not found.", 404);

  const db = getDb();
  const menus = await db
    .prepare("SELECT * FROM menus WHERE restaurant_id = ? ORDER BY created_at DESC")
    .all(restaurant.id);
  const history = await db
    .prepare(
      "SELECT * FROM restaurant_status_history WHERE restaurant_id = ? ORDER BY created_at DESC"
    )
    .all(restaurant.id);
  const qrCodes = await db
    .prepare("SELECT * FROM qr_codes WHERE restaurant_id = ? ORDER BY created_at DESC")
    .all(restaurant.id);
  const notifications = await db
    .prepare(
      "SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 10"
    )
    .all(user.id);

  return ok({ restaurant, menus, history, qrCodes, notifications });
}

const patchSchema = z.object({
  name: z.string().trim().min(2).optional(),
  address: z.string().trim().min(5).optional(),
  contact_phone: z.string().trim().min(7).optional(),
  contact_email: z.string().trim().email().optional(),
  currency: z.enum(["INR", "USD", "EUR", "GBP", "AED"]).optional(),
  logo_url: z.string().nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const restaurant = await assertRestaurantOwnership(id, user.id);
  if (!restaurant) return fail("Restaurant not found.", 404);

  if (restaurant.status === "suspended" || restaurant.status === "rejected") {
    return fail("Cannot edit a suspended or rejected restaurant.", 403);
  }

  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Invalid input.", 400);
  }

  const db = getDb();
  const nextName = parsed.data.name ?? restaurant.name;
  let nextSlug = restaurant.slug;

  // FR-RP-08: Slug is locked after first QR generation
  if (parsed.data.name && !restaurant.slug_locked) {
    const base = slugifyRestaurantName(parsed.data.name);
    let candidate = base;
    let suffix = 2;
    while (
      await db
        .prepare("SELECT id FROM restaurants WHERE slug = ? AND id != ?")
        .get(candidate, restaurant.id)
    ) {
      candidate = `${base}-${suffix++}`;
    }
    nextSlug = candidate;
  }

  const nextLogo =
    parsed.data.logo_url !== undefined
      ? sanitizeImageUrl(parsed.data.logo_url)
      : restaurant.logo_url;

  await db.prepare(`
    UPDATE restaurants
    SET name = ?, slug = ?, logo_url = ?, address = ?, contact_phone = ?,
        contact_email = ?, currency = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    nextName,
    nextSlug,
    nextLogo,
    parsed.data.address ?? restaurant.address,
    parsed.data.contact_phone ?? restaurant.contact_phone,
    parsed.data.contact_email ?? restaurant.contact_email,
    parsed.data.currency ?? restaurant.currency,
    restaurant.id
  );

  await syncPublishedRestaurantMenus(restaurant.id);
  menuCache.invalidateRestaurant(restaurant.slug, restaurant.short_code);
  menuCache.invalidateRestaurant(nextSlug, restaurant.short_code);

  const updated = await assertRestaurantOwnership(restaurant.id, user.id);
  return ok({ restaurant: updated });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const restaurant = await assertRestaurantOwnership(id, user.id);
  if (!restaurant) return fail("Restaurant not found.", 404);

  // BR-7 & FR-RP-07: Soft delete so printed QR codes show friendly unavailable page
  const db = getDb();
  await db.prepare(
    "UPDATE restaurants SET deleted_at = datetime('now'), updated_at = datetime('now') WHERE id = ?"
  ).run(restaurant.id);

  await writeRestaurantStatusHistory({
    restaurantId: restaurant.id,
    fromStatus: restaurant.status,
    toStatus: "deleted",
    actorId: user.id,
    reason: "Soft deleted by owner",
  });

  await writeAuditLog({
    actorId: user.id,
    actorEmail: user.email,
    action: "restaurant.soft_deleted",
    targetType: "restaurant",
    targetId: restaurant.id,
  });

  menuCache.invalidateRestaurant(restaurant.slug, restaurant.short_code);
  return ok({ message: "Restaurant archived safely." });
}
