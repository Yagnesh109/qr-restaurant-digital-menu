import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { assertRestaurantOwnership, getCurrentUser } from "@/lib/auth";
import { DEFAULT_THEME_SETTINGS } from "@/lib/theme";
import type { TemplateRecord } from "@/types/menu";

const createMenuSchema = z.object({
  name: z.string().trim().min(2, "Menu name is required."),
  templateId: z.string().optional(),
  mode: z.enum(["template", "manual", "csv"]).default("manual"),
  language: z.string().trim().min(2).max(5).default("en"),
});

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
    .prepare(
      `SELECT m.*,
        (SELECT COUNT(*) FROM categories c WHERE c.menu_id = m.id) as category_count,
        (SELECT COUNT(*) FROM items i INNER JOIN categories c ON c.id = i.category_id WHERE c.menu_id = m.id) as item_count
       FROM menus m WHERE m.restaurant_id = ? ORDER BY m.created_at DESC`
    )
    .all(restaurant.id);

  return ok({ menus });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const restaurant = await assertRestaurantOwnership(id, user.id);
  if (!restaurant) return fail("Restaurant not found.", 404);

  // BR-2: Only Approved/Active restaurants can build menus
  if (restaurant.status !== "approved") {
    return fail(
      "Restaurant must be approved by an admin before creating menus.",
      403
    );
  }

  const body = await req.json();
  const parsed = createMenuSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Invalid menu input.", 400);
  }

  const db = getDb();
  let themeSettings = JSON.stringify(DEFAULT_THEME_SETTINGS);
  let themeName = `${parsed.data.name} Theme`;
  let resolvedTemplateId: string | null = null;

  if (parsed.data.templateId) {
    const tpl = (await db
      .prepare("SELECT * FROM templates WHERE id = ? AND is_active = 1")
      .get(parsed.data.templateId)) as TemplateRecord | undefined;
    if (tpl) {
      themeSettings = typeof tpl.default_theme_settings === "string" ? tpl.default_theme_settings : JSON.stringify(tpl.default_theme_settings);
      themeName = tpl.name;
      resolvedTemplateId = tpl.id;
    }
  }

  const themeId = crypto.randomUUID();
  await db.prepare(
    "INSERT INTO themes (id, restaurant_id, template_id, name, settings) VALUES (?, ?, ?, ?, ?)"
  ).run(themeId, restaurant.id, resolvedTemplateId, themeName, themeSettings);

  const menuId = crypto.randomUUID();
  const langs = JSON.stringify([parsed.data.language]);
  await db.prepare(`
    INSERT INTO menus (id, restaurant_id, name, status, theme_id, language, available_languages)
    VALUES (?, ?, ?, 'draft', ?, ?, ?)
  `).run(menuId, restaurant.id, parsed.data.name, themeId, parsed.data.language, langs);

  // If template path chosen, seed starter categories & sample items so owner starts fast
  if (parsed.data.mode === "template") {
    const cat1 = crypto.randomUUID();
    const cat2 = crypto.randomUUID();
    await db.prepare(
      "INSERT INTO categories (id, menu_id, name, sort_order) VALUES (?, ?, ?, ?)"
    ).run(cat1, menuId, "Starters", 0);
    await db.prepare(
      "INSERT INTO categories (id, menu_id, name, sort_order) VALUES (?, ?, ?, ?)"
    ).run(cat2, menuId, "Mains", 1);

    await db.prepare(
      `INSERT INTO items (id, category_id, name, description, price, is_veg, is_available, sort_order)
       VALUES (?, ?, ?, ?, ?, TRUE, TRUE, ?)`
    ).run(
      crypto.randomUUID(),
      cat1,
      "Chef's Signature Starter",
      "Crispy seasonal appetizer served with house dip.",
      19900,
      0
    );
    await db.prepare(
      `INSERT INTO items (id, category_id, name, description, price, is_veg, is_available, sort_order)
       VALUES (?, ?, ?, ?, ?, TRUE, TRUE, ?)`
    ).run(
      crypto.randomUUID(),
      cat2,
      "House Special Platter",
      "Slow-cooked signature main served fresh.",
      34900,
      0
    );
  }

  const menu = await db.prepare("SELECT * FROM menus WHERE id = ?").get(menuId);
  return ok({ menu }, 201);
}
