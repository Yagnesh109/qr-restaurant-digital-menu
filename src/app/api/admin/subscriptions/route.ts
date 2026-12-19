import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { ok, fail } from "@/lib/api-response";
import { getCurrentAdmin } from "@/lib/auth";
import { ensureSubscriptionColumn } from "@/lib/subscription";

let plansTableEnsured = false;

async function ensurePlansTable() {
  if (plansTableEnsured) return;
  const db = getDb();
  if (db.isPostgres) {
    await db.exec(`
      CREATE TABLE IF NOT EXISTS subscription_plans (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        monthly_price INTEGER NOT NULL DEFAULT 0,
        yearly_price INTEGER NOT NULL DEFAULT 0,
        restaurant_limit INTEGER NOT NULL DEFAULT 1,
        menu_limit INTEGER NOT NULL DEFAULT 3,
        features_json TEXT NOT NULL DEFAULT '[]',
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
  } else {
    await db.exec(`
      CREATE TABLE IF NOT EXISTS subscription_plans (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        monthly_price INTEGER NOT NULL DEFAULT 0,
        yearly_price INTEGER NOT NULL DEFAULT 0,
        restaurant_limit INTEGER NOT NULL DEFAULT 1,
        menu_limit INTEGER NOT NULL DEFAULT 3,
        features_json TEXT NOT NULL DEFAULT '[]',
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);
  }

  const countRow = await db
    .prepare("SELECT COUNT(*) as cnt FROM subscription_plans")
    .get<{ cnt: number }>();

  if (Number(countRow?.cnt || 0) === 0) {
    const defaults = [
      {
        name: "Starter",
        monthly_price: 0,
        yearly_price: 0,
        restaurant_limit: 1,
        menu_limit: 2,
        features: ["1 Restaurant", "Up to 2 Digital Menus", "Standard QR Codes", "Basic Analytics"],
      },
      {
        name: "Pro",
        monthly_price: 999,
        yearly_price: 9990,
        restaurant_limit: 3,
        menu_limit: 10,
        features: ["Up to 3 Restaurants", "10 Digital Menus", "Custom Themes & Branding", "Bulk QR Export", "Multi-Language Menus"],
      },
      {
        name: "Enterprise",
        monthly_price: 2499,
        yearly_price: 24990,
        restaurant_limit: 20,
        menu_limit: 100,
        features: ["Up to 20 Restaurants", "100 Digital Menus", "Priority Support", "Custom Domain Ready", "Advanced Analytics"],
      },
    ];
    for (const p of defaults) {
      await db
        .prepare(
          `INSERT INTO subscription_plans (id, name, monthly_price, yearly_price, restaurant_limit, menu_limit, features_json, is_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
        )
        .run(
          crypto.randomUUID(),
          p.name,
          p.monthly_price,
          p.yearly_price,
          p.restaurant_limit,
          p.menu_limit,
          JSON.stringify(p.features)
        );
    }
  }

  plansTableEnsured = true;
}

const createPlanSchema = z.object({
  name: z.string().trim().min(2).max(60),
  monthlyPrice: z.number().min(0),
  yearlyPrice: z.number().min(0),
  restaurantLimit: z.number().int().min(1),
  menuLimit: z.number().int().min(1),
  features: z.array(z.string().trim().min(1)).default([]),
});

const patchPlanSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(2).max(60).optional(),
  monthlyPrice: z.number().min(0).optional(),
  yearlyPrice: z.number().min(0).optional(),
  restaurantLimit: z.number().int().min(1).optional(),
  menuLimit: z.number().int().min(1).optional(),
  features: z.array(z.string().trim().min(1)).optional(),
  isActive: z.boolean().optional(),
});

export async function GET() {
  await ensureSeeded();
  await ensureSubscriptionColumn();
  await ensurePlansTable();

  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const db = getDb();
  const [planRows, restaurantRows] = await Promise.all([
    db
      .prepare("SELECT * FROM subscription_plans ORDER BY monthly_price ASC, created_at ASC")
      .all<Record<string, unknown>>(),
    db
      .prepare(
        `SELECT r.id, r.name, r.slug, r.status, r.subscription_active, r.created_at, r.updated_at,
          u.name as owner_name, u.email as owner_email
         FROM restaurants r
         INNER JOIN users u ON u.id = r.owner_id
         WHERE r.deleted_at IS NULL
         ORDER BY r.created_at DESC`
      )
      .all<Record<string, unknown>>(),
  ]);

  const plans = planRows.map((p) => {
    let features: string[] = [];
    try {
      features = JSON.parse(String(p.features_json || "[]"));
    } catch {
      features = [];
    }
    return {
      id: String(p.id),
      name: String(p.name),
      monthly_price: Number(p.monthly_price || 0),
      yearly_price: Number(p.yearly_price || 0),
      restaurant_limit: Number(p.restaurant_limit || 1),
      menu_limit: Number(p.menu_limit || 1),
      features,
      is_active: p.is_active === 1 || p.is_active === true,
      subscriber_count: 0,
    };
  });

  // Map real restaurants honestly (no fabricated payment amounts)
  const subscriptions = restaurantRows.map((r) => {
    const isActive = r.subscription_active !== 0 && r.subscription_active !== false;
    return {
      id: String(r.id),
      restaurant_id: String(r.id),
      restaurant_name: String(r.name),
      owner_name: String(r.owner_name),
      owner_email: String(r.owner_email),
      plan_name: "Unassigned",
      billing_cycle: "—",
      start_date: String(r.created_at),
      renewal_date: null as string | null,
      amount: null as number | null,
      status: isActive ? "active" : "expired",
    };
  });

  return ok({
    plans,
    subscriptions,
    payments: [],
    hasBillingData: false,
  });
}

export async function POST(req: NextRequest) {
  await ensureSeeded();
  await ensurePlansTable();
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const body = await req.json();
  const parsed = createPlanSchema.safeParse(body);
  if (!parsed.success) {
    return fail("Invalid plan payload.", 400, parsed.error.flatten());
  }

  const id = crypto.randomUUID();
  const db = getDb();
  await db
    .prepare(
      `INSERT INTO subscription_plans (id, name, monthly_price, yearly_price, restaurant_limit, menu_limit, features_json, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
    )
    .run(
      id,
      parsed.data.name,
      parsed.data.monthlyPrice,
      parsed.data.yearlyPrice,
      parsed.data.restaurantLimit,
      parsed.data.menuLimit,
      JSON.stringify(parsed.data.features)
    );

  return ok({ id, message: "Plan created." }, 201);
}

export async function PATCH(req: NextRequest) {
  await ensureSeeded();
  await ensurePlansTable();
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const body = await req.json();
  const parsed = patchPlanSchema.safeParse(body);
  if (!parsed.success) {
    return fail("Invalid update payload.", 400, parsed.error.flatten());
  }

  const db = getDb();
  const existing = await db
    .prepare("SELECT * FROM subscription_plans WHERE id = ?")
    .get<Record<string, unknown>>(parsed.data.id);
  if (!existing) {
    return fail("Plan not found.", 404);
  }

  await db
    .prepare(
      `UPDATE subscription_plans
       SET name = ?, monthly_price = ?, yearly_price = ?, restaurant_limit = ?, menu_limit = ?, features_json = ?, is_active = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(
      parsed.data.name ?? existing.name,
      parsed.data.monthlyPrice ?? existing.monthly_price,
      parsed.data.yearlyPrice ?? existing.yearly_price,
      parsed.data.restaurantLimit ?? existing.restaurant_limit,
      parsed.data.menuLimit ?? existing.menu_limit,
      parsed.data.features !== undefined
        ? JSON.stringify(parsed.data.features)
        : existing.features_json,
      parsed.data.isActive !== undefined
        ? parsed.data.isActive
          ? 1
          : 0
        : existing.is_active,
      parsed.data.id
    );

  return ok({ message: "Plan updated." });
}
