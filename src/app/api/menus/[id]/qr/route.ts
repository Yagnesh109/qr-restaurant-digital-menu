import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { assertMenuOwnership, getCurrentUser } from "@/lib/auth";
import {
  buildAbsoluteQrTargetUrl,
  generateQrAssets,
  resolveQrBaseUrl,
  resolveRequestOrigin,
} from "@/lib/qr";
import type { QRCodeRecord } from "@/types/menu";

const generateQrSchema = z.object({
  tableLabels: z.array(z.string().trim().min(1).max(20)).optional(),
  useShortCode: z.boolean().default(false),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const owned = await assertMenuOwnership(id, user.id);
  if (!owned) return fail("Menu not found.", 404);

  // BR-3 & FR-QR-01: QR enabled ONLY when restaurant is Active AND menu is Published
  if (owned.restaurant.status !== "approved") {
    return fail(
      "Restaurant must be approved (Active) before generating QR codes.",
      403
    );
  }
  if (owned.menu.status !== "published") {
    return fail(
      "Publish your menu first before generating QR codes (BR-3).",
      400
    );
  }

  const body = await req.json().catch(() => ({}));
  const parsed = generateQrSchema.safeParse(body);
  if (!parsed.success) {
    return fail("Invalid QR request.", 400);
  }

  const baseUrl = resolveQrBaseUrl(resolveRequestOrigin(req));

  const labels: Array<string | null> =
    parsed.data.tableLabels && parsed.data.tableLabels.length > 0
      ? parsed.data.tableLabels
      : [null];

  const db = getDb();
  const createdOrExisting: QRCodeRecord[] = [];

  for (const label of labels) {
    const existing = label
      ? ((await db
          .prepare(
            "SELECT * FROM qr_codes WHERE menu_id = ? AND table_label = ?"
          )
          .get(owned.menu.id, label)) as QRCodeRecord | undefined)
      : ((await db
          .prepare(
            "SELECT * FROM qr_codes WHERE menu_id = ? AND table_label IS NULL"
          )
          .get(owned.menu.id)) as QRCodeRecord | undefined);

    // FR-QR-07: Regenerating never changes QR URL
    const relativePath = existing
      ? existing.url
      : `${
          parsed.data.useShortCode
            ? `/q/${owned.restaurant.short_code}`
            : `/m/${owned.restaurant.slug}`
        }${label ? `?table=${encodeURIComponent(label)}` : ""}`;

    const qrId = existing ? existing.id : crypto.randomUUID();
    const targetUrl = buildAbsoluteQrTargetUrl(baseUrl, relativePath);
    const assets = await generateQrAssets({ qrId, targetUrl });

    if (existing) {
      await db.prepare("UPDATE qr_codes SET png_url = ?, svg_url = ? WHERE id = ?").run(
        assets.pngUrl,
        assets.svgUrl,
        existing.id
      );
      createdOrExisting.push({
        ...existing,
        png_url: assets.pngUrl,
        svg_url: assets.svgUrl,
      });
    } else {
      await db.prepare(`
        INSERT INTO qr_codes (id, restaurant_id, menu_id, table_label, short_code, url, png_url, svg_url)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        qrId,
        owned.restaurant.id,
        owned.menu.id,
        label,
        owned.restaurant.short_code,
        relativePath,
        assets.pngUrl,
        assets.svgUrl
      );
      const row = (await db
        .prepare("SELECT * FROM qr_codes WHERE id = ?")
        .get(qrId)) as unknown as QRCodeRecord;
      createdOrExisting.push(row);
    }
  }

  // FR-RP-08: Lock slug after first QR generation
  if (!owned.restaurant.slug_locked) {
    await db.prepare("UPDATE restaurants SET slug_locked = TRUE WHERE id = ?").run(
      owned.restaurant.id
    );
  }

  return ok({ qrCodes: createdOrExisting }, 201);
}
