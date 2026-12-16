import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { ok, fail } from "@/lib/api-response";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentAdmin } from "@/lib/auth";
import { DEFAULT_THEME_SETTINGS, parseThemeSettings } from "@/lib/theme";
import type { TemplateRecord } from "@/types/menu";

export async function GET() {
  await ensureSeeded();
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const db = getDb();
  const rows = (await db
    .prepare("SELECT * FROM templates ORDER BY created_at ASC")
    .all()) as unknown as TemplateRecord[];

  return ok({
    templates: rows.map((t) => ({
      ...t,
      settings: parseThemeSettings(t.default_theme_settings),
    })),
  });
}

const createTemplateSchema = z.object({
  name: z.string().trim().min(2),
  category_tag: z.string().trim().min(2),
  description: z.string().trim().min(4),
  default_theme_settings: z.record(z.unknown()).optional(),
});

export async function POST(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const body = await req.json();
  const parsed = createTemplateSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Invalid template.", 400);
  }

  const db = getDb();
  const id = `tpl-${crypto.randomUUID().slice(0, 8)}`;
  const settings = {
    ...DEFAULT_THEME_SETTINGS,
    ...(parsed.data.default_theme_settings || {}),
  };

  await db.prepare(
    `INSERT INTO templates (id, name, category_tag, description, default_theme_settings, is_active)
     VALUES (?, ?, ?, ?, ?, TRUE)`
  ).run(
    id,
    parsed.data.name,
    parsed.data.category_tag,
    parsed.data.description,
    JSON.stringify(settings)
  );

  await writeAuditLog({
    actorId: admin.id,
    actorEmail: admin.email,
    action: "template.created",
    targetType: "template",
    targetId: id,
    reason: parsed.data.name,
  });

  return ok({ id }, 201);
}

const patchTemplateSchema = z.object({
  id: z.string(),
  is_active: z.boolean().optional(),
  name: z.string().trim().min(2).optional(),
  description: z.string().trim().optional(),
});

export async function PATCH(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const body = await req.json();
  const parsed = patchTemplateSchema.safeParse(body);
  if (!parsed.success) {
    return fail("Invalid template update.", 400);
  }

  const db = getDb();
  const tpl = (await db
    .prepare("SELECT * FROM templates WHERE id = ?")
    .get(parsed.data.id)) as TemplateRecord | undefined;
  if (!tpl) return fail("Template not found.", 404);

  const nextActive = parsed.data.is_active !== undefined ? Boolean(parsed.data.is_active) : Boolean(tpl.is_active);

  await db.prepare(
    "UPDATE templates SET is_active = ?, name = ?, description = ? WHERE id = ?"
  ).run(
    nextActive,
    parsed.data.name ?? tpl.name,
    parsed.data.description ?? tpl.description,
    tpl.id
  );

  await writeAuditLog({
    actorId: admin.id,
    actorEmail: admin.email,
    action: "template.updated",
    targetType: "template",
    targetId: tpl.id,
  });

  return ok({ message: "Template updated." });
}

export async function DELETE(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  let id = req.nextUrl.searchParams.get("id");
  if (!id) {
    try {
      const body = await req.json();
      if (typeof body?.id === "string") id = body.id;
    } catch {
      // ignore empty body
    }
  }

  if (!id) {
    return fail("Template id is required.", 400);
  }

  const db = getDb();
  const tpl = (await db
    .prepare("SELECT * FROM templates WHERE id = ?")
    .get(id)) as TemplateRecord | undefined;
  if (!tpl) return fail("Template not found.", 404);

  await db.prepare("DELETE FROM templates WHERE id = ?").run(tpl.id);

  await writeAuditLog({
    actorId: admin.id,
    actorEmail: admin.email,
    action: "template.deleted",
    targetType: "template",
    targetId: tpl.id,
    reason: tpl.name,
  });

  return ok({ message: "Template deleted." });
}
