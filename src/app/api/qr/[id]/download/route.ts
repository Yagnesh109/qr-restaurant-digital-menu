import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { fail } from "@/lib/api-response";
import { assertQrOwnership, getCurrentUser } from "@/lib/auth";
import {
  buildAbsoluteQrTargetUrl,
  generateQrPdf,
  renderQrBuffers,
  resolveQrBaseUrl,
  resolveRequestOrigin,
} from "@/lib/qr";
import type { MenuRecord } from "@/types/menu";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const owned = await assertQrOwnership(id, user.id);
  if (!owned) return fail("QR code not found.", 404);

  const format = req.nextUrl.searchParams.get("format") || "png";
  const db = getDb();
  const menu = (await db
    .prepare("SELECT * FROM menus WHERE id = ?")
    .get(owned.qr.menu_id)) as MenuRecord | undefined;

  const baseUrl = resolveQrBaseUrl(resolveRequestOrigin(req));
  const targetUrl = buildAbsoluteQrTargetUrl(baseUrl, owned.qr.url);
  const assets = await renderQrBuffers(targetUrl);

  const fileSuffix = owned.qr.table_label
    ? `${owned.restaurant.slug}-${owned.qr.table_label}`
    : owned.restaurant.slug;

  if (format === "svg") {
    return new NextResponse(assets.svgString, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileSuffix}-qr.svg"`,
      },
    });
  }

  if (format === "pdf-a4" || format === "pdf-tent" || format === "pdf") {
    const layout = format === "pdf-tent" ? "tent" : "a4";
    const pdfBytes = await generateQrPdf({
      layout,
      items: [
        {
          restaurantName: owned.restaurant.name,
          menuName: menu?.name || "Digital Menu",
          tableLabel: owned.qr.table_label,
          targetUrl,
          pngBuffer: assets.pngBuffer,
        },
      ],
    });
    return new NextResponse(new Uint8Array(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${fileSuffix}-${layout}-qr.pdf"`,
      },
    });
  }

  return new NextResponse(new Uint8Array(assets.pngBuffer), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `attachment; filename="${fileSuffix}-qr.png"`,
    },
  });
}
