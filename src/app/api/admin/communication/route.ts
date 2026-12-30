import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { ok, fail } from "@/lib/api-response";
import { getCurrentAdmin } from "@/lib/auth";
import { ensureOwnerExtensions } from "@/lib/owner-db";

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
        target_audience TEXT NOT NULL DEFAULT 'all_restaurants',
        delivery_channel TEXT NOT NULL DEFAULT 'in_app',
        schedule_date TEXT,
        status TEXT NOT NULL DEFAULT 'draft',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
  } else {
    await db.exec(`
      CREATE TABLE IF NOT EXISTS admin_notifications (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'info',
        target_audience TEXT NOT NULL DEFAULT 'all_restaurants',
        delivery_channel TEXT NOT NULL DEFAULT 'in_app',
        schedule_date TEXT,
        status TEXT NOT NULL DEFAULT 'draft',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);
  }
  commTablesEnsured = true;
}

const notificationSchema = z.object({
  kind: z.literal("notification").default("notification"),
  title: z.string().trim().min(2).max(120),
  message: z.string().trim().min(2).max(2000),
  type: z.enum(["info", "warning", "promotion", "system"]).default("info"),
  targetAudience: z
    .enum(["all_restaurants", "selected_restaurant", "all_owners", "selected_restaurants"])
    .default("all_restaurants"),
  restaurantId: z.string().trim().optional().nullable(),
  deliveryChannel: z.literal("in_app").default("in_app"),
  scheduleDate: z.string().optional().nullable(),
  status: z.enum(["draft", "scheduled", "sent"]).default("draft"),
});

export async function GET() {
  await ensureSeeded();
  await ensureCommTables();
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const db = getDb();
  const [notifications, restaurants] = await Promise.all([
    db.prepare("SELECT * FROM admin_notifications ORDER BY created_at DESC LIMIT 100").all(),
    db
      .prepare(
        `SELECT r.id, r.name, r.slug, r.owner_id, u.name as owner_name, u.email as owner_email
         FROM restaurants r
         INNER JOIN users u ON u.id = r.owner_id
         WHERE r.deleted_at IS NULL
         ORDER BY r.name ASC`
      )
      .all(),
  ]);

  return ok({ notifications, restaurants });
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

  const parsed = notificationSchema.safeParse(body);
  if (!parsed.success) {
    return fail("Invalid notification payload.", 400, parsed.error.flatten());
  }

  const isSpecific =
    parsed.data.targetAudience === "selected_restaurant" ||
    parsed.data.targetAudience === "selected_restaurants";

  if (isSpecific && !parsed.data.restaurantId) {
    return fail("Please select a specific restaurant.", 400);
  }

  let audienceLabel = "all_restaurants";
  let targetOwners: Array<{ id: string; email: string }> = [];

  if (isSpecific && parsed.data.restaurantId) {
    const row = (await db
      .prepare(
        `SELECT r.name as restaurant_name, u.id, u.email
         FROM restaurants r
         INNER JOIN users u ON u.id = r.owner_id
         WHERE r.id = ? AND r.deleted_at IS NULL`
      )
      .get(parsed.data.restaurantId)) as
      | { restaurant_name: string; id: string; email: string }
      | undefined;

    if (!row) {
      return fail("Selected restaurant not found.", 404);
    }
    audienceLabel = `restaurant: ${row.restaurant_name}`;
    targetOwners = [{ id: row.id, email: row.email }];
  } else {
    targetOwners = (await db
      .prepare(
        `SELECT DISTINCT u.id, u.email
         FROM users u
         INNER JOIN restaurants r ON r.owner_id = u.id
         WHERE r.deleted_at IS NULL`
      )
      .all()) as Array<{ id: string; email: string }>;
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
      audienceLabel,
      "in_app",
      parsed.data.scheduleDate || null,
      parsed.data.status
    );

  // Deliver immediately to restaurant owner(s) in-app notifications when sent
  if (parsed.data.status === "sent" && targetOwners.length > 0) {
    await ensureOwnerExtensions();
    const insertNotif = db.prepare(
      `INSERT INTO notifications (id, user_id, channel, recipient, subject, body, status, is_read, category)
       VALUES (?, ?, 'email', ?, ?, ?, 'sent', 0, 'system')`
    );
    for (const owner of targetOwners) {
      await insertNotif.run(
        crypto.randomUUID(),
        owner.id,
        owner.email,
        parsed.data.title,
        parsed.data.message
      );
    }
  }

  return ok({ id, deliveredTo: parsed.data.status === "sent" ? targetOwners.length : 0 }, 201);
}

const patchNotificationSchema = z.object({
  id: z.string().trim().min(1),
  title: z.string().trim().min(2).max(120),
  message: z.string().trim().min(2).max(2000),
  type: z.enum(["info", "warning", "promotion", "system"]).default("info"),
  targetAudience: z
    .enum(["all_restaurants", "selected_restaurant", "all_owners", "selected_restaurants"])
    .default("all_restaurants"),
  restaurantId: z.string().trim().optional().nullable(),
  deliveryChannel: z.literal("in_app").default("in_app"),
  scheduleDate: z.string().optional().nullable(),
  status: z.enum(["draft", "scheduled", "sent"]).default("draft"),
});

export async function PATCH(req: NextRequest) {
  await ensureSeeded();
  await ensureCommTables();
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const body = await req.json();
  const parsed = patchNotificationSchema.safeParse(body);
  if (!parsed.success) {
    return fail("Invalid notification update payload.", 400, parsed.error.flatten());
  }

  const db = getDb();
  const existing = await db
    .prepare("SELECT * FROM admin_notifications WHERE id = ?")
    .get<Record<string, unknown>>(parsed.data.id);
  if (!existing) {
    return fail("Notification not found.", 404);
  }

  const isSpecific =
    parsed.data.targetAudience === "selected_restaurant" ||
    parsed.data.targetAudience === "selected_restaurants";

  if (isSpecific && !parsed.data.restaurantId) {
    return fail("Please select a specific restaurant.", 400);
  }

  let audienceLabel = "all_restaurants";
  let targetOwners: Array<{ id: string; email: string }> = [];

  if (isSpecific && parsed.data.restaurantId) {
    const row = (await db
      .prepare(
        `SELECT r.name as restaurant_name, u.id, u.email
         FROM restaurants r
         INNER JOIN users u ON u.id = r.owner_id
         WHERE r.id = ? AND r.deleted_at IS NULL`
      )
      .get(parsed.data.restaurantId)) as
      | { restaurant_name: string; id: string; email: string }
      | undefined;

    if (!row) {
      return fail("Selected restaurant not found.", 404);
    }
    audienceLabel = `restaurant: ${row.restaurant_name}`;
    targetOwners = [{ id: row.id, email: row.email }];
  } else {
    targetOwners = (await db
      .prepare(
        `SELECT DISTINCT u.id, u.email
         FROM users u
         INNER JOIN restaurants r ON r.owner_id = u.id
         WHERE r.deleted_at IS NULL`
      )
      .all()) as Array<{ id: string; email: string }>;
  }

  await db
    .prepare(
      `UPDATE admin_notifications
       SET title = ?, message = ?, type = ?, target_audience = ?, delivery_channel = ?, schedule_date = ?, status = ?
       WHERE id = ?`
    )
    .run(
      parsed.data.title,
      parsed.data.message,
      parsed.data.type,
      audienceLabel,
      "in_app",
      parsed.data.scheduleDate || null,
      parsed.data.status,
      parsed.data.id
    );

  if (parsed.data.status === "sent" && targetOwners.length > 0) {
    await ensureOwnerExtensions();
    const insertNotif = db.prepare(
      `INSERT INTO notifications (id, user_id, channel, recipient, subject, body, status, is_read, category)
       VALUES (?, ?, 'email', ?, ?, ?, 'sent', 0, 'system')`
    );
    for (const owner of targetOwners) {
      await insertNotif.run(
        crypto.randomUUID(),
        owner.id,
        owner.email,
        parsed.data.title,
        parsed.data.message
      );
    }
  }

  return ok({
    message: "Notification updated.",
    deliveredTo: parsed.data.status === "sent" ? targetOwners.length : 0,
  });
}

export async function DELETE(req: NextRequest) {
  await ensureSeeded();
  await ensureCommTables();
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return fail("Missing id.", 400);

  const db = getDb();
  await db.prepare("DELETE FROM admin_notifications WHERE id = ?").run(id);
  return ok({ message: "Notification deleted." });
}
