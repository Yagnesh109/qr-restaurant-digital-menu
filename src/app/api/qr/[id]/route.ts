import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { assertQrOwnership, getCurrentUser } from "@/lib/auth";
import { ensureOwnerExtensions } from "@/lib/owner-db";
import {
  buildAbsoluteQrTargetUrl,
  generateQrAssets,
  resolveQrBaseUrl,
  resolveRequestOrigin,
} from "@/lib/qr";

const patchQrSchema = z.object({
  is_active: z.boolean().optional(),
  regenerate: z.boolean().optional(),
  table_label: z.string().trim().max(24).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  await ensureOwnerExtensions();
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const owned = await assertQrOwnership(id, user.id);
  if (!owned) return fail("QR code not found.", 404);

  const body = await req.json();
  const parsed = patchQrSchema.safeParse(body);
  if (!parsed.success) {
    return fail("Invalid QR update payload.", 400);
  }

  const db = getDb();
  let pngUrl = owned.qr.png_url;
  let svgUrl = owned.qr.svg_url;

  if (parsed.data.regenerate) {
    const baseUrl = resolveQrBaseUrl(resolveRequestOrigin(req));
    const targetUrl = buildAbsoluteQrTargetUrl(baseUrl, owned.qr.url);
    const assets = await generateQrAssets({ qrId: owned.qr.id, targetUrl });
    pngUrl = assets.pngUrl;
    svgUrl = assets.svgUrl;
  }

  const nextActive =
    parsed.data.is_active !== undefined
      ? Boolean(parsed.data.is_active)
      : owned.qr.is_active !== 0 && owned.qr.is_active !== false;

  const nextLabel =
    parsed.data.table_label !== undefined
      ? parsed.data.table_label
      : owned.qr.table_label;

  await db
    .prepare(
      "UPDATE qr_codes SET is_active = ?, table_label = ?, png_url = ?, svg_url = ? WHERE id = ?"
    )
    .run(nextActive, nextLabel, pngUrl, svgUrl, owned.qr.id);

  const updated = await db
    .prepare("SELECT * FROM qr_codes WHERE id = ?")
    .get(owned.qr.id);
  return ok({ qrCode: updated });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const owned = await assertQrOwnership(id, user.id);
  if (!owned) return fail("QR code not found.", 404);

  const db = getDb();
  await db.prepare("DELETE FROM qr_codes WHERE id = ?").run(owned.qr.id);

  if (!process.env.VERCEL) {
    try {
      const qrDir = path.join(process.cwd(), "public", "uploads", "qr");
      for (const ext of ["png", "svg"]) {
        const filePath = path.join(qrDir, `${owned.qr.id}.${ext}`);
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      }
    } catch {
      // Ignore filesystem cleanup errors
    }
  }

  return ok({ message: "QR code permanently deleted." });
}
