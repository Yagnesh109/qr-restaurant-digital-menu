import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { ok, fail } from "@/lib/api-response";
import { getCurrentUser } from "@/lib/auth";

const createReportSchema = z.object({
  restaurantId: z.string().trim().min(1, "Please select a restaurant."),
  reason: z.string().trim().min(3, "Subject/reason is required.").max(150),
  details: z.string().trim().min(5, "Please describe the issue.").max(2000),
});

export async function GET() {
  await ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);

  const db = getDb();
  const reports = await db
    .prepare(
      `SELECT ar.*, r.name as restaurant_name
       FROM abuse_reports ar
       INNER JOIN restaurants r ON r.id = ar.restaurant_id
       WHERE r.owner_id = ?
       ORDER BY ar.created_at DESC
       LIMIT 100`
    )
    .all(user.id);

  return ok({ reports });
}

export async function POST(req: NextRequest) {
  await ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);

  const body = await req.json();
  const parsed = createReportSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Invalid report payload.", 400);
  }

  const db = getDb();
  const restaurant = (await db
    .prepare("SELECT id, name FROM restaurants WHERE id = ? AND owner_id = ? AND deleted_at IS NULL")
    .get(parsed.data.restaurantId, user.id)) as { id: string; name: string } | undefined;

  if (!restaurant) {
    return fail("Restaurant not found or access denied.", 404);
  }

  const id = crypto.randomUUID();
  await db
    .prepare(
      `INSERT INTO abuse_reports (id, restaurant_id, reason, details, status)
       VALUES (?, ?, ?, ?, 'open')`
    )
    .run(id, restaurant.id, parsed.data.reason, parsed.data.details);

  return ok({ id, message: "Report sent to platform admin." }, 201);
}
