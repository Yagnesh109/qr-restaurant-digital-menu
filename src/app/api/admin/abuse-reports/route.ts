import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { ok, fail } from "@/lib/api-response";
import { writeAuditLog, writeRestaurantStatusHistory } from "@/lib/audit";
import { getCurrentAdmin } from "@/lib/auth";
import { menuCache } from "@/lib/cache";
import type { RestaurantRecord } from "@/types/menu";

export async function GET() {
  await ensureSeeded();
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const db = getDb();
  const reports = await db
    .prepare(
      `SELECT ar.*, r.name as restaurant_name, r.slug as restaurant_slug, r.status as restaurant_status
       FROM abuse_reports ar
       INNER JOIN restaurants r ON r.id = ar.restaurant_id
       ORDER BY CASE WHEN ar.status = 'open' THEN 0 ELSE 1 END, ar.created_at DESC`
    )
    .all();

  return ok({ reports });
}

const patchReportSchema = z.object({
  reportId: z.string(),
  action: z.enum(["resolve", "dismiss", "suspend_restaurant", "unpublish_menus"]),
  notes: z.string().trim().optional(),
});

export async function PATCH(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const body = await req.json();
  const parsed = patchReportSchema.safeParse(body);
  if (!parsed.success) {
    return fail("Invalid abuse report action.", 400);
  }

  const db = getDb();
  const report = (await db
    .prepare("SELECT * FROM abuse_reports WHERE id = ?")
    .get(parsed.data.reportId)) as
    | { id: string; restaurant_id: string; reason: string }
    | undefined;
  if (!report) return fail("Report not found.", 404);

  const restaurant = (await db
    .prepare("SELECT * FROM restaurants WHERE id = ?")
    .get(report.restaurant_id)) as RestaurantRecord | undefined;

  if (parsed.data.action === "suspend_restaurant" && restaurant) {
    await db.prepare(
      "UPDATE restaurants SET status = 'suspended', review_notes = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(parsed.data.notes || `Suspended due to abuse report: ${report.reason}`, restaurant.id);

    await writeRestaurantStatusHistory({
      restaurantId: restaurant.id,
      fromStatus: restaurant.status,
      toStatus: "suspended",
      actorId: admin.id,
      reason: parsed.data.notes || report.reason,
    });
    menuCache.invalidateRestaurant(restaurant.slug, restaurant.short_code);
  } else if (parsed.data.action === "unpublish_menus" && restaurant) {
    await db.prepare(
      "UPDATE menus SET status = 'draft', updated_at = datetime('now') WHERE restaurant_id = ?"
    ).run(restaurant.id);
    menuCache.invalidateRestaurant(restaurant.slug, restaurant.short_code);
  }

  const nextStatus = parsed.data.action === "dismiss" ? "dismissed" : "resolved";
  await db.prepare(
    "UPDATE abuse_reports SET status = ?, resolution_notes = ?, resolved_at = datetime('now') WHERE id = ?"
  ).run(nextStatus, parsed.data.notes || parsed.data.action, report.id);

  await writeAuditLog({
    actorId: admin.id,
    actorEmail: admin.email,
    action: `abuse_report.${parsed.data.action}`,
    targetType: "abuse_report",
    targetId: report.id,
    reason: parsed.data.notes || report.reason,
  });

  return ok({ message: "Abuse report updated." });
}
