import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { ok } from "@/lib/api-response";
import { parseThemeSettings } from "@/lib/theme";
import type { TemplateRecord } from "@/types/menu";

export async function GET() {
  await ensureSeeded();
  const db = getDb();
  const rows = (await db
    .prepare("SELECT * FROM templates WHERE is_active = 1 ORDER BY created_at ASC")
    .all()) as unknown as TemplateRecord[];

  const templates = rows.map((t) => ({
    ...t,
    settings: parseThemeSettings(t.default_theme_settings),
  }));

  return ok({ templates });
}
