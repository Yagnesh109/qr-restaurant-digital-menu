import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { assertQrOwnership, getCurrentUser } from "@/lib/auth";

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
