import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";

const reportSchema = z.object({
  restaurantId: z.string(),
  reason: z.string().trim().min(3, "Reason is required."),
  details: z.string().trim().max(500).optional(),
});

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = reportSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Invalid report.", 400);
  }

  const db = getDb();
  const exists = await db
    .prepare("SELECT id FROM restaurants WHERE id = ? AND deleted_at IS NULL")
    .get(parsed.data.restaurantId);
  if (!exists) return fail("Restaurant not found.", 404);

  await db.prepare(
    "INSERT INTO abuse_reports (id, restaurant_id, reason, details) VALUES (?, ?, ?, ?)"
  ).run(
    crypto.randomUUID(),
    parsed.data.restaurantId,
    parsed.data.reason,
    parsed.data.details ?? null
  );

  return ok({ message: "Report submitted to platform team." }, 201);
}
