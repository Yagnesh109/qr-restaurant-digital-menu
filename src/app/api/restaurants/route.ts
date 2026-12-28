import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { ok, fail } from "@/lib/api-response";
import { writeRestaurantStatusHistory } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { queueNotification } from "@/lib/notifications";
import { ensureSubscriptionColumn } from "@/lib/subscription";
import { ensureOwnerExtensions } from "@/lib/owner-db";
import {
  generateShortCode,
  sanitizeImageUrl,
  slugifyRestaurantName,
} from "@/lib/validation";
import type { RestaurantRecord } from "@/types/menu";

const createRestaurantSchema = z.object({
  name: z.string().trim().min(2, "Restaurant name is required."),
  slug: z.string().trim().optional(),
  description: z.string().trim().max(600).optional().nullable(),
  cuisine_type: z.string().trim().max(120).optional().nullable(),
  opening_hours: z.string().trim().max(200).optional().nullable(),
  address: z.string().trim().min(5, "Full address is required."),
  contact_phone: z.string().trim().min(7, "Contact phone is required."),
  contact_email: z.string().trim().email("Valid contact email is required."),
  currency: z.enum(["INR", "USD", "EUR", "GBP", "AED"]).default("INR"),
  logo_url: z.string().nullable().optional(),
  cover_image_url: z.string().nullable().optional(),
});

export async function GET() {
  await ensureSeeded();
  await ensureSubscriptionColumn();
  await ensureOwnerExtensions();
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);

  const db = getDb();
  const todayIso = new Date().toISOString().slice(0, 10);
  const restaurants = await db
    .prepare(
      `SELECT r.*,
        (SELECT COUNT(*) FROM menus m WHERE m.restaurant_id = r.id) as menu_count,
        (SELECT COUNT(*) FROM menus m WHERE m.restaurant_id = r.id AND m.status = 'published') as published_menu_count,
        (SELECT COUNT(*) FROM scan_events s WHERE s.restaurant_id = r.id) as scan_count,
        (SELECT COUNT(*) FROM qr_codes q WHERE q.restaurant_id = r.id) as qr_count,
        (SELECT COUNT(*) FROM orders o WHERE o.restaurant_id = r.id) as order_count,
        (SELECT COUNT(*) FROM orders o WHERE o.restaurant_id = r.id AND o.created_at >= ?) as today_order_count
       FROM restaurants r
       WHERE r.owner_id = ? AND r.deleted_at IS NULL
       ORDER BY r.created_at DESC`
    )
    .all(todayIso, user.id);

  return ok({ restaurants });
}

export async function POST(req: NextRequest) {
  await ensureSeeded();
  await ensureOwnerExtensions();
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);

  // FR-AU-02: Unverified users cannot submit a restaurant for approval
  if (!user.verified) {
    return fail(
      "Please verify your email or phone OTP before submitting a restaurant.",
      403
    );
  }

  const body = await req.json();
  const parsed = createRestaurantSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Invalid input.", 400);
  }

  const db = getDb();

  // Prevent accidental exact duplicate active restaurants for the same owner
  const dup = await db
    .prepare(
      `SELECT id FROM restaurants
       WHERE owner_id = ? AND LOWER(name) = LOWER(?) AND LOWER(address) = LOWER(?) AND deleted_at IS NULL`
    )
    .get(user.id, parsed.data.name, parsed.data.address);
  if (dup) {
    return fail(
      "A restaurant with the same name and address already exists in your account.",
      409
    );
  }

  const baseSlug = slugifyRestaurantName(
    parsed.data.slug && parsed.data.slug.trim().length > 0
      ? parsed.data.slug
      : parsed.data.name
  );
  let slug = baseSlug;
  let suffix = 2;
  while (
    await db.prepare("SELECT id FROM restaurants WHERE slug = ?").get(slug)
  ) {
    slug = `${baseSlug}-${suffix++}`;
  }

  let shortCode = generateShortCode(6);
  while (
    await db.prepare("SELECT id FROM restaurants WHERE short_code = ?").get(shortCode)
  ) {
    shortCode = generateShortCode(6);
  }

  const restaurantId = crypto.randomUUID();
  const logoUrl = sanitizeImageUrl(parsed.data.logo_url);
  const coverImageUrl = sanitizeImageUrl(parsed.data.cover_image_url);

  // BR-1: After registration, restaurant status remains Pending
  await db.prepare(`
    INSERT INTO restaurants (
      id, owner_id, name, slug, short_code, slug_locked, logo_url, cover_image_url,
      description, cuisine_type, opening_hours,
      address, contact_phone, contact_email, currency, status
    ) VALUES (?, ?, ?, ?, ?, FALSE, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
  `).run(
    restaurantId,
    user.id,
    parsed.data.name,
    slug,
    shortCode,
    logoUrl,
    coverImageUrl,
    parsed.data.description ?? null,
    parsed.data.cuisine_type ?? null,
    parsed.data.opening_hours ?? null,
    parsed.data.address,
    parsed.data.contact_phone,
    parsed.data.contact_email,
    parsed.data.currency
  );

  await writeRestaurantStatusHistory({
    restaurantId,
    fromStatus: null,
    toStatus: "pending",
    actorId: user.id,
    reason: "Initial application submitted",
  });

  // FR-NT-02: Application submitted receipt
  await queueNotification({
    userId: user.id,
    channel: "email",
    recipient: user.email,
    subject: `Application received for ${parsed.data.name}`,
    body: `Your restaurant "${parsed.data.name}" has been submitted for admin review. Public link will be /m/${slug}.`,
  });

  const restaurant = (await db
    .prepare("SELECT * FROM restaurants WHERE id = ?")
    .get(restaurantId)) as unknown as RestaurantRecord;

  return ok({ restaurant }, 201);
}
