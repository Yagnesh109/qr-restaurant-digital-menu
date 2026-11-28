import { NextRequest, NextResponse } from "next/server";
import { buildSampleCsv, buildSampleXlsx } from "@/lib/bulk-import";

export async function GET(req: NextRequest) {
  const format = req.nextUrl.searchParams.get("format") || "csv";

  if (format === "xlsx") {
    const buffer = await buildSampleXlsx();
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="qr-menu-sample.xlsx"',
      },
    });
  }

  const csv = buildSampleCsv();
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="qr-menu-sample.csv"',
    },
  });
}
