import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { assertRestaurantOwnership, getCurrentUser } from "@/lib/auth";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const restaurant = await assertRestaurantOwnership(id, user.id);
  if (!restaurant) return fail("Restaurant not found.", 404);

  const daysParam = Number(req.nextUrl.searchParams.get("days") || "30");
  const days = Number.isFinite(daysParam) && daysParam > 0 && daysParam <= 365 ? daysParam : 30;
  const format = req.nextUrl.searchParams.get("format");

  const db = getDb();
  const modifier = `-${days} days`;

  const totalScans = Number(
    ((
      await db
        .prepare(
          "SELECT COUNT(*) as c FROM scan_events WHERE restaurant_id = ? AND scanned_at >= datetime('now', ?)"
        )
        .get(restaurant.id, modifier)
    ) as { c: number | string } | undefined)?.c ?? 0
  );

  const scansByDay = (await db
    .prepare(
      `SELECT substr(scanned_at, 1, 10) as day, COUNT(*) as count
       FROM scan_events
       WHERE restaurant_id = ? AND scanned_at >= datetime('now', ?)
       GROUP BY day
       ORDER BY day ASC`
    )
    .all(restaurant.id, modifier)) as Array<{ day: string; count: number }>;

  const scansByDevice = (await db
    .prepare(
      `SELECT device_type as device, COUNT(*) as count
       FROM scan_events
       WHERE restaurant_id = ? AND scanned_at >= datetime('now', ?)
       GROUP BY device_type`
    )
    .all(restaurant.id, modifier)) as Array<{ device: string; count: number }>;

  const scansByTable = (await db
    .prepare(
      `SELECT COALESCE(table_label, 'Main Menu QR') as label, COUNT(*) as count
       FROM scan_events
       WHERE restaurant_id = ? AND scanned_at >= datetime('now', ?)
       GROUP BY table_label
       ORDER BY count DESC`
    )
    .all(restaurant.id, modifier)) as Array<{ label: string; count: number }>;

  const peakHours = (await db
    .prepare(
      `SELECT strftime('%H', scanned_at) as hour, COUNT(*) as count
       FROM scan_events
       WHERE restaurant_id = ? AND scanned_at >= datetime('now', ?)
       GROUP BY hour
       ORDER BY hour ASC`
    )
    .all(restaurant.id, modifier)) as Array<{ hour: string; count: number }>;

  if (format === "csv") {
    const lines = ["date,scans", ...scansByDay.map((r) => `${r.day},${r.count}`)];
    return new NextResponse(lines.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${restaurant.slug}-scan-analytics.csv"`,
      },
    });
  }

  return ok({
    days,
    totalScans,
    scansByDay,
    scansByDevice,
    scansByTable,
    peakHours,
  });
}
