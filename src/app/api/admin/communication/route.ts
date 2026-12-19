import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { ok, fail } from "@/lib/api-response";
import { getCurrentAdmin } from "@/lib/auth";

let commTablesEnsured = false;

async function ensureCommTables() {
  if (commTablesEnsured) return;
  const db = getDb();
  if (db.isPostgres) {
    await db.exec(`
      CREATE TABLE IF NOT EXISTS admin_notifications (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'info',
        target_audience TEXT NOT NULL DEFAULT 'all_owners',
        delivery_channel TEXT NOT NULL DEFAULT 'email',
        schedule_date TEXT,
        status TEXT NOT NULL DEFAULT 'draft',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS announcements (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        content TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL DEFAULT 'General',
        audience TEXT NOT NULL DEFAULT 'All Owners',
        publish_date TEXT,
        expiry_date TEXT,
        status TEXT NOT NULL DEFAULT 'draft',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
  } else {
    await db.exec(`
      CREATE TABLE IF NOT EXISTS admin_notifications (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'info',
        target_audience TEXT NOT NULL DEFAULT 'all_owners',
        delivery_channel TEXT NOT NULL DEFAULT 'email',
        schedule_date TEXT,
        status TEXT NOT NULL DEFAULT 'draft',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE IF NOT EXISTS announcements (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        content TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL DEFAULT 'General',
        audience TEXT NOT NULL DEFAULT 'All Owners',
        publish_date TEXT,
        expiry_date TEXT,
        status TEXT NOT NULL DEFAULT 'draft',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);
  }
  commTablesEnsured = true;
}

const notificationSchema = z.object({
  kind: z.literal("notification"),
  title: z.string().trim().min(2).max(120),
  message: z.string().trim().min(2).max(2000),
  type: z.enum(["info", "warning", "promotion", "system"]).default("info"),
  targetAudience: z.enum(["all_owners", "selected_owners", "selected_restaurants"]).default("all_owners"),
  deliveryChannel: z.enum(["email", "in_app", "sms", "all"]).default("email"),
  scheduleDate: z.string().optional().nullable(),
  status: z.enum(["draft", "scheduled", "sent"]).default("draft"),
});

const announcementSchema = z.object({
  kind: z.literal("announcement"),
  id: z.string().optional(),
  title: z.string().trim().min(2).max(140),
  description: z.string().trim().max(400).default(""),
  content: z.string().trim().max(5000).default(""),
  category: z.string().trim().min(1).max(60).default("General"),
  audience: z.string().trim().min(1).max(60).default("All Owners"),
  publishDate: z.string().optional().nullable(),
  expiryDate: z.string().optional().nullable(),
  status: z.enum(["draft", "scheduled", "published"]).default("draft"),
});

export async function GET() {
  await ensureSeeded();
  await ensureCommTables();
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const db = getDb();
  const [notifications, announcements] = await Promise.all([
    db.prepare("SELECT * FROM admin_notifications ORDER BY created_at DESC LIMIT 100").all(),
    db.prepare("SELECT * FROM announcements ORDER BY created_at DESC LIMIT 100").all(),
  ]);

  return ok({ notifications, announcements });
}

export async function POST(req: NextRequest) {
  await ensureSeeded();
  await ensureCommTables();
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const body = await req.json();
  const db = getDb();

  if (body?.kind === "notification") {
    const parsed = notificationSchema.safeParse(body);
    if (!parsed.success) {
      return fail("Invalid notification payload.", 400, parsed.error.flatten());
    }
    const id = crypto.randomUUID();
    await db
      .prepare(
        `INSERT INTO admin_notifications (id, title, message, type, target_audience, delivery_channel, schedule_date, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        parsed.data.title,
        parsed.data.message,
        parsed.data.type,
        parsed.data.targetAudience,
        parsed.data.deliveryChannel,
        parsed.data.scheduleDate || null,
        parsed.data.status
      );
    return ok({ id }, 201);
  }

  if (body?.kind === "announcement") {
    const parsed = announcementSchema.safeParse(body);
    if (!parsed.success) {
      return fail("Invalid announcement payload.", 400, parsed.error.flatten());
    }
    const id = crypto.randomUUID();
    await db
      .prepare(
        `INSERT INTO announcements (id, title, description, content, category, audience, publish_date, expiry_date, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        parsed.data.title,
        parsed.data.description,
        parsed.data.content,
        parsed.data.category,
        parsed.data.audience,
        parsed.data.publishDate || null,
        parsed.data.expiryDate || null,
        parsed.data.status
      );
    return ok({ id }, 201);
  }

  return fail("Unsupported kind.", 400);
}

export async function PATCH(req: NextRequest) {
  await ensureSeeded();
  await ensureCommTables();
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const body = await req.json();
  const db = getDb();

  if (body?.kind === "announcement" && body?.id) {
    const existing = await db
      .prepare("SELECT * FROM announcements WHERE id = ?")
      .get<Record<string, unknown>>(String(body.id));
    if (!existing) return fail("Announcement not found.", 404);

    await db
      .prepare(
        `UPDATE announcements
         SET title = ?, description = ?, content = ?, category = ?, audience = ?, publish_date = ?, expiry_date = ?, status = ?, updated_at = datetime('now')
         WHERE id = ?`
      )
      .run(
        body.title ?? existing.title,
        body.description ?? existing.description,
        body.content ?? existing.content,
        body.category ?? existing.category,
        body.audience ?? existing.audience,
        body.publishDate !== undefined ? body.publishDate : existing.publish_date,
        body.expiryDate !== undefined ? body.expiryDate : existing.expiry_date,
        body.status ?? existing.status,
        String(body.id)
      );
    return ok({ message: "Announcement updated." });
  }

  return fail("Invalid update request.", 400);
}

export async function DELETE(req: NextRequest) {
  await ensureSeeded();
  await ensureCommTables();
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const id = req.nextUrl.searchParams.get("id");
  const kind = req.nextUrl.searchParams.get("kind") || "announcement";
  if (!id) return fail("Missing id.", 400);

  const db = getDb();
  if (kind === "announcement") {
    await db.prepare("DELETE FROM announcements WHERE id = ?").run(id);
    return ok({ message: "Announcement deleted." });
  }
  await db.prepare("DELETE FROM admin_notifications WHERE id = ?").run(id);
  return ok({ message: "Notification deleted." });
}
