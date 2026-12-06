import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { assertMenuOwnership, getCurrentUser } from "@/lib/auth";
import { menuCache } from "@/lib/cache";
import { syncPublishedMenuIfLive } from "@/lib/menu-service";
import { parseThemeSettings } from "@/lib/theme";
import type { CategoryRecord, ItemRecord, ThemeRecord } from "@/types/menu";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const owned = await assertMenuOwnership(id, user.id);
  if (!owned) return fail("Menu not found.", 404);

  const db = getDb();
  const categories = (await db
    .prepare(
      "SELECT * FROM categories WHERE menu_id = ? ORDER BY sort_order ASC, created_at ASC"
    )
    .all(owned.menu.id)) as unknown as CategoryRecord[];

  const items = (await db
    .prepare(
      `SELECT i.* FROM items i
       INNER JOIN categories c ON c.id = i.category_id
       WHERE c.menu_id = ?
       ORDER BY i.sort_order ASC, i.created_at ASC`
    )
    .all(owned.menu.id)) as unknown as ItemRecord[];

  const theme = owned.menu.theme_id
    ? ((await db
        .prepare("SELECT * FROM themes WHERE id = ?")
        .get(owned.menu.theme_id)) as ThemeRecord | undefined)
    : undefined;

  const translations = await db
    .prepare("SELECT * FROM menu_translations WHERE menu_id = ?")
    .all(owned.menu.id);

  const qrCodes = await db
    .prepare("SELECT * FROM qr_codes WHERE menu_id = ? ORDER BY created_at DESC")
    .all(owned.menu.id);

  return ok({
    menu: owned.menu,
    restaurant: owned.restaurant,
    categories,
    items,
    theme: theme
      ? { ...theme, parsedSettings: parseThemeSettings(theme.settings) }
      : { id: null, name: "Default", parsedSettings: parseThemeSettings(null) },
    translations,
    qrCodes,
  });
}

const patchMenuSchema = z.object({
  name: z.string().trim().min(2).optional(),
  language: z.string().trim().min(2).max(5).optional(),
  available_languages: z.array(z.string().trim().min(2).max(5)).optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const owned = await assertMenuOwnership(id, user.id);
  if (!owned) return fail("Menu not found.", 404);

  const body = await req.json();
  const parsed = patchMenuSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Invalid input.", 400);
  }

  const db = getDb();
  const nextName = parsed.data.name ?? owned.menu.name;
  const nextLang = parsed.data.language ?? owned.menu.language;
  const nextLangs = parsed.data.available_languages
    ? JSON.stringify(Array.from(new Set([nextLang, ...parsed.data.available_languages])))
    : (typeof owned.menu.available_languages === "string" ? owned.menu.available_languages : JSON.stringify(owned.menu.available_languages));

  await db.prepare(
    "UPDATE menus SET name = ?, language = ?, available_languages = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(nextName, nextLang, nextLangs, owned.menu.id);

  await syncPublishedMenuIfLive(owned.menu.id);

  const updated = await db
    .prepare("SELECT * FROM menus WHERE id = ?")
    .get(owned.menu.id);
  return ok({ menu: updated });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const owned = await assertMenuOwnership(id, user.id);
  if (!owned) return fail("Menu not found.", 404);

  const db = getDb();
  await db.prepare("DELETE FROM menus WHERE id = ?").run(owned.menu.id);
  menuCache.invalidateRestaurant(
    owned.restaurant.slug,
    owned.restaurant.short_code
  );
  return ok({ message: "Menu deleted." });
}
