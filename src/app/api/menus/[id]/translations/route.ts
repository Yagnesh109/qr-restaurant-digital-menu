import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { assertMenuOwnership, getCurrentUser } from "@/lib/auth";

const translationsSchema = z.object({
  language: z.string().trim().min(2).max(5),
  entries: z.array(
    z.object({
      entityType: z.enum(["category", "item"]),
      entityId: z.string(),
      translatedName: z.string().trim(),
      translatedDescription: z.string().trim().optional(),
    })
  ),
});

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const owned = await assertMenuOwnership(id, user.id);
  if (!owned) return fail("Menu not found.", 404);

  const body = await req.json();
  const parsed = translationsSchema.safeParse(body);
  if (!parsed.success) {
    return fail("Invalid translations payload.", 400);
  }

  const db = getDb();
  const upsert = db.prepare(`
    INSERT INTO menu_translations (id, menu_id, language, entity_type, entity_id, translated_name, translated_description)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(menu_id, language, entity_type, entity_id)
    DO UPDATE SET translated_name = excluded.translated_name, translated_description = excluded.translated_description
  `);

  for (const entry of parsed.data.entries) {
    if (!entry.translatedName) continue;
    await upsert.run(
      crypto.randomUUID(),
      owned.menu.id,
      parsed.data.language,
      entry.entityType,
      entry.entityId,
      entry.translatedName,
      entry.translatedDescription ?? null
    );
  }

  // Ensure language is registered in menu.available_languages
  let langs: string[] = [owned.menu.language || "en"];
  try {
    langs =
      typeof owned.menu.available_languages === "string"
        ? (JSON.parse(owned.menu.available_languages) as string[])
        : (owned.menu.available_languages as string[]);
  } catch {
    // ignore
  }
  if (!langs.includes(parsed.data.language)) {
    langs.push(parsed.data.language);
    await db.prepare("UPDATE menus SET available_languages = ? WHERE id = ?").run(
      JSON.stringify(langs),
      owned.menu.id
    );
  }

  return ok({ message: "Translations saved.", availableLanguages: langs });
}
