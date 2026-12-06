import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { assertMenuOwnership, getCurrentUser } from "@/lib/auth";
import { syncPublishedMenuIfLive } from "@/lib/menu-service";
import { parseThemeSettings } from "@/lib/theme";
import type { TemplateRecord, ThemeSettings } from "@/types/menu";

const themeSchema = z.object({
  menuId: z.string(),
  templateId: z.string().optional(),
  name: z.string().trim().min(1).optional(),
  settings: z.custom<ThemeSettings>().optional(),
});

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);

  const body = await req.json();
  const parsed = themeSchema.safeParse(body);
  if (!parsed.success) {
    return fail("Invalid theme payload.", 400);
  }

  const owned = await assertMenuOwnership(parsed.data.menuId, user.id);
  if (!owned) return fail("Menu not found.", 404);

  const db = getDb();
  let nextSettings: ThemeSettings;
  let nextName = parsed.data.name || "Custom Theme";
  let templateId: string | null = null;

  if (parsed.data.templateId) {
    const tpl = (await db
      .prepare("SELECT * FROM templates WHERE id = ? AND is_active = 1")
      .get(parsed.data.templateId)) as TemplateRecord | undefined;
    if (!tpl) return fail("Template not found.", 404);
    nextSettings = parseThemeSettings(tpl.default_theme_settings);
    nextName = tpl.name;
    templateId = tpl.id;
  } else if (parsed.data.settings) {
    // FR-CD-03: Block invalid layouts where menu section is completely disabled
    const hasMenuSection = parsed.data.settings.sections?.some(
      (s) => s.type === "menu" && s.enabled
    );
    if (!hasMenuSection) {
      return fail(
        "Theme layout must keep the Menu section enabled before saving.",
        400
      );
    }
    nextSettings = parsed.data.settings;
  } else {
    return fail("Provide either templateId or settings.", 400);
  }

  if (owned.menu.theme_id) {
    await db.prepare(
      `UPDATE themes
       SET template_id = COALESCE(?, template_id), name = ?, settings = ?, updated_at = datetime('now')
       WHERE id = ? AND restaurant_id = ?`
    ).run(
      templateId,
      nextName,
      JSON.stringify(nextSettings),
      owned.menu.theme_id,
      owned.restaurant.id
    );
    await syncPublishedMenuIfLive(owned.menu.id);
    return ok({
      themeId: owned.menu.theme_id,
      name: nextName,
      settings: nextSettings,
    });
  }

  const newThemeId = crypto.randomUUID();
  await db.prepare(
    "INSERT INTO themes (id, restaurant_id, template_id, name, settings) VALUES (?, ?, ?, ?, ?)"
  ).run(
    newThemeId,
    owned.restaurant.id,
    templateId,
    nextName,
    JSON.stringify(nextSettings)
  );
  await db.prepare("UPDATE menus SET theme_id = ? WHERE id = ?").run(
    newThemeId,
    owned.menu.id
  );
  await syncPublishedMenuIfLive(owned.menu.id);

  return ok({ themeId: newThemeId, name: nextName, settings: nextSettings }, 201);
}
