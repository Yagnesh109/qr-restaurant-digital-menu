import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { assertRestaurantOwnership, getCurrentUser } from "@/lib/auth";
import { syncPublishedRestaurantMenus } from "@/lib/menu-service";
import { ensureOwnerExtensions } from "@/lib/owner-db";
import { sanitizeImageUrl } from "@/lib/validation";

const brandingSchema = z.object({
  logo_url: z.string().nullable().optional(),
  cover_image_url: z.string().nullable().optional(),
  description: z.string().trim().max(600).nullable().optional(),
  cuisine_type: z.string().trim().max(120).nullable().optional(),
  opening_hours: z.string().trim().max(200).nullable().optional(),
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

  return ok({
    branding: {
      restaurantId: restaurant.id,
      name: restaurant.name,
      slug: restaurant.slug,
      logo_url: restaurant.logo_url,
      cover_image_url: restaurant.cover_image_url ?? null,
      description: restaurant.description ?? null,
      cuisine_type: restaurant.cuisine_type ?? null,
      opening_hours: restaurant.opening_hours ?? null,
    },
  });
}

export async function PATCH(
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
  const parsed = brandingSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Invalid branding update.", 400);
  }

  const db = getDb();
  const nextLogo =
    parsed.data.logo_url !== undefined
      ? sanitizeImageUrl(parsed.data.logo_url)
      : restaurant.logo_url;
  const nextCover =
    parsed.data.cover_image_url !== undefined
      ? sanitizeImageUrl(parsed.data.cover_image_url)
      : (restaurant.cover_image_url ?? null);

  await db
    .prepare(
      `UPDATE restaurants
       SET logo_url = ?, cover_image_url = ?, description = ?, cuisine_type = ?, opening_hours = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(
      nextLogo,
      nextCover,
      parsed.data.description !== undefined
        ? parsed.data.description
        : (restaurant.description ?? null),
      parsed.data.cuisine_type !== undefined
        ? parsed.data.cuisine_type
        : (restaurant.cuisine_type ?? null),
      parsed.data.opening_hours !== undefined
        ? parsed.data.opening_hours
        : (restaurant.opening_hours ?? null),
      restaurant.id
    );

  await syncPublishedRestaurantMenus(restaurant.id);
  const updated = await assertRestaurantOwnership(restaurant.id, user.id);
  return ok({ restaurant: updated });
}
