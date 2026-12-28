import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { fail } from "@/lib/api-response";
import { assertMenuOwnership, getCurrentUser } from "@/lib/auth";
import {
  buildAbsoluteQrTargetUrl,
  generateBulkQrZip,
  generateQrPdf,
  renderQrBuffers,
  resolveQrBaseUrl,
  resolveRequestOrigin,
} from "@/lib/qr";
import type { QRCodeRecord } from "@/types/menu";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const owned = await assertMenuOwnership(id, user.id);
  if (!owned) return fail("Menu not found.", 404);

  const db = getDb();
  let qrs = (await db
    .prepare("SELECT * FROM qr_codes WHERE menu_id = ? ORDER BY created_at ASC")
    .all(owned.menu.id)) as unknown as QRCodeRecord[];

  const qrIdsParam = req.nextUrl.searchParams.get("qrIds");
  if (qrIdsParam) {
    const selectedSet = new Set(
      qrIdsParam
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    );
    qrs = qrs.filter((q) => selectedSet.has(q.id));
  }

  if (qrs.length === 0) {
    return fail("No QR codes selected or generated for this menu yet.", 404);
  }

  const format = req.nextUrl.searchParams.get("format") || "pdf";
  const layoutParam = req.nextUrl.searchParams.get("layout");
  const layout: "tent" | "a4" | "sheet" =
    layoutParam === "a4" || layoutParam === "sheet" ? layoutParam : "tent";
  const baseUrl = resolveQrBaseUrl(resolveRequestOrigin(req));

  const generated = await Promise.all(
    qrs.map(async (qr) => {
      const targetUrl = buildAbsoluteQrTargetUrl(baseUrl, qr.url);
      const assets = await renderQrBuffers(targetUrl);
      return { qr, targetUrl, assets };
    })
  );

  if (format === "zip") {
    const zipBuf = await generateBulkQrZip(
      generated.map(({ qr, assets }) => ({
        filename: qr.table_label
          ? `${owned.restaurant.slug}-table-${qr.table_label}`
          : `${owned.restaurant.slug}-main`,
        pngBuffer: assets.pngBuffer,
        svgString: assets.svgString,
      }))
    );
    return new NextResponse(new Uint8Array(zipBuf), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${owned.restaurant.slug}-qr-codes.zip"`,
      },
    });
  }

  const pdfBytes = await generateQrPdf({
    layout,
    items: generated.map(({ qr, targetUrl, assets }) => ({
      restaurantName: owned.restaurant.name,
      menuName: owned.menu.name,
      tableLabel: qr.table_label,
      targetUrl,
      pngBuffer: assets.pngBuffer,
    })),
  });

  return new NextResponse(new Uint8Array(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${owned.restaurant.slug}-all-tables.pdf"`,
    },
  });
}
