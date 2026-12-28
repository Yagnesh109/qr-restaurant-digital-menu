import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import QRCode from "qrcode";
import JSZip from "jszip";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import {
  getLocalUploadRoot,
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
} from "@/lib/cloudinary";

function findLanIpv4Address(): string | null {
  const ifaces = os.networkInterfaces();
  const candidates: Array<{ name: string; address: string; score: number }> = [];

  for (const [name, list] of Object.entries(ifaces)) {
    if (!list) continue;
    const lower = name.toLowerCase();
    // Skip virtual adapters like WSL, Hyper-V, VirtualBox, VMware
    if (
      lower.includes("wsl") ||
      lower.includes("vethernet") ||
      lower.includes("hyper-v") ||
      lower.includes("virtual") ||
      lower.includes("vmware") ||
      lower.includes("loopback")
    ) {
      continue;
    }

    for (const net of list) {
      if (net.family === "IPv4" && !net.internal) {
        let score = 1;
        if (lower.includes("wi-fi") || lower.includes("wifi") || lower.includes("wlan")) {
          score = 3;
        } else if (lower.includes("ethernet")) {
          score = 2;
        }
        candidates.push({ name, address: net.address, score });
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.address ?? null;
}

function isLocalHost(hostOrUrl: string): boolean {
  const lower = hostOrUrl.toLowerCase();
  return (
    lower.includes("localhost") ||
    lower.includes("127.0.0.1") ||
    lower.includes("0.0.0.0")
  );
}

/**
 * Extracts the public origin from proxy headers (Render, Vercel, Nginx, etc.)
 * before falling back to nextUrl.origin.
 */
export function resolveRequestOrigin(req: {
  headers: { get(name: string): string | null };
  nextUrl: { origin: string; protocol: string };
}): string {
  const forwardedHost = req.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const forwardedProto = req.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();

  if (forwardedHost && !isLocalHost(forwardedHost)) {
    const proto = forwardedProto || "https";
    return `${proto}://${forwardedHost}`;
  }

  const host = req.headers.get("host")?.split(",")[0]?.trim();
  if (host && !isLocalHost(host)) {
    const proto =
      forwardedProto ||
      (req.nextUrl.protocol ? req.nextUrl.protocol.replace(/:$/, "") : "https");
    return `${proto}://${host}`;
  }

  return req.nextUrl.origin;
}

/**
 * Resolves a phone-scannable base URL for QR codes.
 * Uses deployed public URL (APP_BASE_URL, proxy origin, RENDER_EXTERNAL_URL, VERCEL_URL),
 * and during local dev swaps localhost for the laptop's active LAN/Wi-Fi IP.
 */
export function resolveQrBaseUrl(requestOrigin?: string): string {
  const explicitAppUrl =
    process.env.APP_BASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (explicitAppUrl && !isLocalHost(explicitAppUrl)) {
    return explicitAppUrl.replace(/\/$/, "");
  }

  if (requestOrigin && !isLocalHost(requestOrigin)) {
    return requestOrigin.replace(/\/$/, "");
  }

  const platformFallback =
    process.env.RENDER_EXTERNAL_URL?.trim() ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL.trim()}` : "");
  if (platformFallback && !isLocalHost(platformFallback)) {
    return platformFallback.replace(/\/$/, "");
  }

  const origin = (requestOrigin || explicitAppUrl || "http://localhost:3000").replace(/\/$/, "");
  try {
    const parsed = new URL(origin);
    if (isLocalHost(parsed.hostname)) {
      const lanIp = findLanIpv4Address();
      if (lanIp) {
        parsed.hostname = lanIp;
        return parsed.toString().replace(/\/$/, "");
      }
    }
    return origin;
  } catch {
    return origin;
  }
}

function ensureQrDir(): string {
  const dir = path.join(getLocalUploadRoot(), "qr");
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

export function buildAbsoluteQrTargetUrl(
  baseUrl: string,
  relativePath: string
): string {
  const cleanBase = baseUrl.replace(/\/$/, "");
  const cleanRel = relativePath.startsWith("/")
    ? relativePath
    : `/${relativePath}`;
  return `${cleanBase}${cleanRel}`;
}

/**
 * Generates in-memory SVG string and 1024x1024 PNG buffer with Error Correction Q (FR-QR-03).
 */
export async function renderQrBuffers(targetUrl: string): Promise<{
  svgString: string;
  pngBuffer: Buffer;
}> {
  const [svgString, pngBuffer] = await Promise.all([
    QRCode.toString(targetUrl, {
      type: "svg",
      errorCorrectionLevel: "Q",
      margin: 4,
      width: 1024,
      color: {
        dark: "#111827",
        light: "#ffffff",
      },
    }),
    QRCode.toBuffer(targetUrl, {
      type: "png",
      errorCorrectionLevel: "Q",
      margin: 4,
      width: 1024,
      color: {
        dark: "#111827",
        light: "#ffffff",
      },
    }),
  ]);

  return { svgString, pngBuffer };
}

/**
 * Generates SVG string and 1024x1024 PNG buffer using qrcode with Error Correction Q (FR-QR-03),
 * and persists them to Cloudinary (when configured) or local uploads/qr fallback.
 */
export async function generateQrAssets(params: {
  qrId: string;
  targetUrl: string;
}): Promise<{
  svgString: string;
  pngBuffer: Buffer;
  pngUrl: string;
  svgUrl: string;
}> {
  const { svgString, pngBuffer } = await renderQrBuffers(params.targetUrl);

  if (isCloudinaryConfigured()) {
    const [pngRes, svgRes] = await Promise.all([
      uploadBufferToCloudinary({
        buffer: pngBuffer,
        subfolder: "qr",
        publicId: `${params.qrId}-png`,
        resourceType: "image",
        format: "png",
        overwrite: true,
      }),
      uploadBufferToCloudinary({
        buffer: Buffer.from(svgString, "utf-8"),
        subfolder: "qr",
        publicId: `${params.qrId}-svg`,
        resourceType: "image",
        format: "svg",
        overwrite: true,
      }),
    ]);

    return {
      svgString,
      pngBuffer,
      pngUrl: pngRes.secure_url,
      svgUrl: svgRes.secure_url,
    };
  }

  const svgFilename = `${params.qrId}.svg`;
  const pngFilename = `${params.qrId}.png`;

  if (!process.env.VERCEL) {
    try {
      const dir = ensureQrDir();
      fs.writeFileSync(path.join(dir, svgFilename), svgString, "utf-8");
      fs.writeFileSync(path.join(dir, pngFilename), pngBuffer);
    } catch {
      // Ignore read-only filesystem errors in serverless environments (e.g. Vercel)
    }
  }

  return {
    svgString,
    pngBuffer,
    pngUrl: `/api/qr/${params.qrId}/download?format=png`,
    svgUrl: `/api/qr/${params.qrId}/download?format=svg`,
  };
}

/**
 * Generates a print-ready A4 or Table-Tent PDF containing the QR code (FR-QR-05).
 */
export async function generateQrPdf(params: {
  items: Array<{
    restaurantName: string;
    menuName: string;
    tableLabel?: string | null;
    targetUrl: string;
    pngBuffer: Buffer;
  }>;
  layout: "a4" | "tent" | "sheet";
}): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  if (params.layout === "sheet") {
    const pageW = 595.28;
    const pageH = 841.89;
    const cols = 2;
    const rows = 3;
    const perPage = cols * rows;
    const marginX = 32;
    const marginY = 36;
    const gap = 16;
    const cellW = (pageW - marginX * 2 - gap * (cols - 1)) / cols;
    const cellH = (pageH - marginY * 2 - gap * (rows - 1)) / rows;

    for (let i = 0; i < params.items.length; i += perPage) {
      const page = pdfDoc.addPage([pageW, pageH]);
      const chunk = params.items.slice(i, i + perPage);

      for (let j = 0; j < chunk.length; j++) {
        const item = chunk[j];
        const col = j % cols;
        const row = Math.floor(j / cols);
        const x = marginX + col * (cellW + gap);
        const y = pageH - marginY - (row + 1) * cellH - row * gap;

        page.drawRectangle({
          x,
          y,
          width: cellW,
          height: cellH,
          borderColor: rgb(0.85, 0.85, 0.85),
          borderWidth: 1,
          color: rgb(1, 1, 1),
        });

        page.drawRectangle({
          x,
          y: y + cellH - 8,
          width: cellW,
          height: 8,
          color: rgb(0.92, 0.35, 0.05),
        });

        const title = item.restaurantName.slice(0, 26);
        const titleW = fontBold.widthOfTextAtSize(title, 11);
        page.drawText(title, {
          x: x + (cellW - titleW) / 2,
          y: y + cellH - 28,
          size: 11,
          font: fontBold,
          color: rgb(0.11, 0.1, 0.09),
        });

        const sub = item.tableLabel ? `Table ${item.tableLabel}` : "Main Menu QR";
        const subW = fontBold.widthOfTextAtSize(sub, 10);
        page.drawText(sub, {
          x: x + (cellW - subW) / 2,
          y: y + cellH - 43,
          size: 10,
          font: fontBold,
          color: rgb(0.92, 0.35, 0.05),
        });

        const qrImage = await pdfDoc.embedPng(item.pngBuffer);
        const qrSize = 135;
        page.drawImage(qrImage, {
          x: x + (cellW - qrSize) / 2,
          y: y + (cellH - qrSize) / 2 - 12,
          width: qrSize,
          height: qrSize,
        });

        const hint = "Scan to view menu";
        const hintW = fontRegular.widthOfTextAtSize(hint, 8);
        page.drawText(hint, {
          x: x + (cellW - hintW) / 2,
          y: y + 14,
          size: 8,
          font: fontRegular,
          color: rgb(0.45, 0.45, 0.45),
        });
      }
    }

    return pdfDoc.save();
  }

  for (const item of params.items) {
    // A4 = 595 x 842 pt, Table Tent = 420 x 595 pt (A5 portrait)
    const width = params.layout === "a4" ? 595.28 : 420;
    const height = params.layout === "a4" ? 841.89 : 595;
    const page = pdfDoc.addPage([width, height]);

    const qrImage = await pdfDoc.embedPng(item.pngBuffer);
    const qrSize = params.layout === "a4" ? 280 : 210;

    // Outer subtle card border
    page.drawRectangle({
      x: 36,
      y: 36,
      width: width - 72,
      height: height - 72,
      borderColor: rgb(0.9, 0.9, 0.9),
      borderWidth: 1.5,
      color: rgb(1, 1, 1),
    });

    // Top accent bar
    page.drawRectangle({
      x: 36,
      y: height - 52,
      width: width - 72,
      height: 16,
      color: rgb(0.92, 0.35, 0.05),
    });

    const titleText = item.restaurantName.slice(0, 42);
    const titleSize = params.layout === "a4" ? 26 : 20;
    const titleWidth = fontBold.widthOfTextAtSize(titleText, titleSize);
    page.drawText(titleText, {
      x: (width - titleWidth) / 2,
      y: height - 110,
      size: titleSize,
      font: fontBold,
      color: rgb(0.11, 0.1, 0.09),
    });

    const subtitle = item.tableLabel
      ? `${item.menuName} · Table ${item.tableLabel}`
      : item.menuName;
    const subSize = 13;
    const subWidth = fontRegular.widthOfTextAtSize(subtitle, subSize);
    page.drawText(subtitle, {
      x: (width - subWidth) / 2,
      y: height - 136,
      size: subSize,
      font: fontRegular,
      color: rgb(0.42, 0.4, 0.38),
    });

    // Quiet margin box behind QR
    const qrX = (width - qrSize) / 2;
    const qrY = (height - qrSize) / 2 - 10;
    page.drawImage(qrImage, {
      x: qrX,
      y: qrY,
      width: qrSize,
      height: qrSize,
    });

    const scanCta = "SCAN FOR LIVE DIGITAL MENU";
    const ctaSize = 15;
    const ctaWidth = fontBold.widthOfTextAtSize(scanCta, ctaSize);
    page.drawText(scanCta, {
      x: (width - ctaWidth) / 2,
      y: qrY - 38,
      size: ctaSize,
      font: fontBold,
      color: rgb(0.92, 0.35, 0.05),
    });

    const helper = "Point your phone camera at the QR code · No app needed";
    const helperSize = 10.5;
    const helperWidth = fontRegular.widthOfTextAtSize(helper, helperSize);
    page.drawText(helper, {
      x: (width - helperWidth) / 2,
      y: qrY - 60,
      size: helperSize,
      font: fontRegular,
      color: rgb(0.45, 0.45, 0.45),
    });

    const urlDisplay = item.targetUrl.slice(0, 72);
    const urlSize = 9;
    const urlWidth = fontRegular.widthOfTextAtSize(urlDisplay, urlSize);
    page.drawText(urlDisplay, {
      x: (width - urlWidth) / 2,
      y: 58,
      size: urlSize,
      font: fontRegular,
      color: rgb(0.55, 0.55, 0.55),
    });
  }

  return pdfDoc.save();
}

export async function generateBulkQrZip(
  entries: Array<{ filename: string; pngBuffer: Buffer; svgString: string }>
): Promise<Buffer> {
  const zip = new JSZip();
  for (const entry of entries) {
    zip.file(`${entry.filename}.png`, entry.pngBuffer);
    zip.file(`${entry.filename}.svg`, entry.svgString);
  }
  return zip.generateAsync({ type: "nodebuffer" });
}
