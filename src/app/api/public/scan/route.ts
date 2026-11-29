import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { detectDeviceType } from "@/lib/validation";

const scanSchema = z.object({
  restaurantId: z.string(),
  menuId: z.string().optional(),
  tableLabel: z.string().max(30).nullable().optional(),
});

/**
 * Anonymous QR scan event logging (FR-PM-08, BR-6, FR-SA-04).
 * Stores zero customer personal data (no IP, no cookies, no user ID).
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = scanSchema.safeParse(body);
    if (!parsed.success) {
      return fail("Invalid scan payload.", 400);
    }

    const db = getDb();
    let qrRow: { id: string } | undefined;

    if (parsed.data.tableLabel) {
      qrRow = (await db
        .prepare(
          "SELECT id FROM qr_codes WHERE restaurant_id = ? AND table_label = ? LIMIT 1"
        )
        .get(parsed.data.restaurantId, parsed.data.tableLabel)) as
        | { id: string }
        | undefined;
    }

    if (!qrRow) {
      qrRow = (await db
        .prepare("SELECT id FROM qr_codes WHERE restaurant_id = ? LIMIT 1")
        .get(parsed.data.restaurantId)) as { id: string } | undefined;
    }

    if (!qrRow) {
      return ok({ recorded: false });
    }

    const deviceType = detectDeviceType(req.headers.get("user-agent"));
    await db.prepare(
      `INSERT INTO scan_events (qr_code_id, restaurant_id, table_label, device_type)
       VALUES (?, ?, ?, ?)`
    ).run(
      qrRow.id,
      parsed.data.restaurantId,
      parsed.data.tableLabel ?? null,
      deviceType
    );

    return ok({ recorded: true });
  } catch {
    return ok({ recorded: false });
  }
}
