import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { assertCategoryOwnership, getCurrentUser } from "@/lib/auth";
import { parsePriceToSmallestUnit } from "@/lib/currency";
import { syncPublishedMenuIfLive } from "@/lib/menu-service";
import { ensureOwnerExtensions } from "@/lib/owner-db";
import { sanitizeImageUrl } from "@/lib/validation";

const createItemSchema = z.object({
  name: z.string().trim().min(1, "Item name is required."),
  description: z.string().trim().default(""),
  price: z.union([z.number(), z.string()]),
  priceInSmallestUnit: z.number().int().nonnegative().optional(),
  image_url: z.string().nullable().optional(),
  is_veg: z.boolean().default(true),
  is_available: z.boolean().default(true),
  is_featured: z.boolean().default(false),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  await ensureOwnerExtensions();
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const owned = await assertCategoryOwnership(id, user.id);
  if (!owned) return fail("Category not found.", 404);

  const body = await req.json();
  const parsed = createItemSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Invalid item input.", 400);
  }

  const pricePaise =
    parsed.data.priceInSmallestUnit !== undefined
      ? parsed.data.priceInSmallestUnit
      : parsePriceToSmallestUnit(parsed.data.price);

  if (pricePaise === null) {
    return fail("Price must be a valid non-negative number.", 400);
  }

  const db = getDb();
  const maxOrder = Number(
    ((
      await db
        .prepare(
          "SELECT COALESCE(MAX(sort_order), -1) as m FROM items WHERE category_id = ?"
        )
        .get(owned.category.id)
    ) as { m: number | string } | undefined)?.m ?? -1
  );

  const itemId = crypto.randomUUID();
  await db.prepare(`
    INSERT INTO items (
      id, category_id, name, description, price, image_url, is_veg, is_available, is_featured, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    itemId,
    owned.category.id,
    parsed.data.name,
    parsed.data.description,
    pricePaise,
    sanitizeImageUrl(parsed.data.image_url),
    Boolean(parsed.data.is_veg),
    Boolean(parsed.data.is_available),
    Boolean(parsed.data.is_featured),
    maxOrder + 1
  );

  await syncPublishedMenuIfLive(owned.menu.id);

  const item = await db.prepare("SELECT * FROM items WHERE id = ?").get(itemId);
  return ok({ item }, 201);
}
