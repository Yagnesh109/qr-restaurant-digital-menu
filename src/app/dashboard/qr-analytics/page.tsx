"use client";

import { useEffect, useState } from "react";
import { Download, Info, Smartphone, ScanLine } from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { useOwner } from "@/components/owner/OwnerContext";
import {
  KpiCard,
  LoadingSkeleton,
  PageHeader,
  RestaurantContextRequired,
} from "@/components/owner/ui";

interface QrAnalyticsData {
  range: { days: number; from: string; to: string };
  scans: {
    totalScans: number;
    scansByDay: Array<{ day: string; count: number }>;
    scansByDevice: Array<{ device: string; count: number }>;
    scansByTable: Array<{ label: string; count: number }>;
    peakHours: Array<{ hour: string; count: number }>;
  };
  notes: { scanDisclaimer: string };
}

export default function QrScanAnalyticsPage() {
  const { selectedRestaurantId, selectedRestaurant } = useOwner();
  const [days, setDays] = useState(30);
  const [data, setData] = useState<QrAnalyticsData | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedRestaurantId) {
      setData(null);
      return;
    }
    let active = true;
    setLoading(true);
    fetch(`/api/owner/analytics?restaurantId=${selectedRestaurantId}&days=${days}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active) setData(d);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedRestaurantId, days]);

  return (
    <OwnerShell
      breadcrumb={[
        { label: "Analytics" },
        { label: "QR Scan Analytics" },
      ]}
    >
      <PageHeader
        title="QR Scan Analytics"
        subtitle={
          selectedRestaurant
            ? `Recorded QR scan events for ${selectedRestaurant.name}.`
            : "Detailed scan trends powered by scan_events."
        }
        actions={
          selectedRestaurantId ? (
            <div className="flex items-center gap-2">
              <select
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold"
              >
                <option value={7}>Last 7 Days</option>
                <option value={30}>Last 30 Days</option>
                <option value={90}>Last 90 Days</option>
              </select>
              <a
                href={`/api/restaurants/${selectedRestaurantId}/analytics?days=${days}&format=csv`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-bold text-white"
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </a>
            </div>
          ) : null
        }
      />

      {!selectedRestaurantId ? (
        <RestaurantContextRequired featureName="QR Scan Analytics" />
      ) : loading || !data ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <KpiCard
              label={`Total Scan Events (${data.range.days}d)`}
              value={data.scans.totalScans}
              hint="Raw scan count, not unique visitors"
              tone="brand"
              icon={<ScanLine className="h-4 w-4" />}
            />
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-stone-500">
                <Smartphone className="h-4 w-4 text-stone-400" /> Device Split
              </p>
              <div className="mt-3 space-y-1.5 text-xs">
                {data.scans.scansByDevice.length === 0 ? (
                  <p className="text-stone-400">No scan events yet.</p>
                ) : (
                  data.scans.scansByDevice.map((d) => (
                    <div key={d.device} className="flex justify-between font-semibold">
                      <span className="uppercase">{d.device}</span>
                      <span className="tabular-nums">{d.count}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
            <KpiCard
              label="Top Table / QR"
              value={data.scans.scansByTable[0]?.label || "—"}
              hint={
                data.scans.scansByTable[0]
                  ? `${data.scans.scansByTable[0].count} scans`
                  : "No scans recorded"
              }
            />
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-extrabold text-stone-900">
              Scans Over Time
            </h2>
            {data.scans.scansByDay.length === 0 ? (
              <p className="py-10 text-center text-xs text-stone-400">
                Scan your live QR menu to populate this trend chart.
              </p>
            ) : (
              <div className="mt-4 flex items-end gap-2 overflow-x-auto pt-4">
                {data.scans.scansByDay.map((d) => {
                  const max = Math.max(
                    ...data.scans.scansByDay.map((x) => x.count),
                    1
                  );
                  const pct = Math.max(10, Math.round((d.count / max) * 100));
                  return (
                    <div
                      key={d.day}
                      className="flex min-w-[40px] flex-col items-center gap-1"
                    >
                      <span className="text-[10px] font-bold text-stone-700">
                        {d.count}
                      </span>
                      <div className="flex h-32 w-6 items-end rounded-md bg-stone-100">
                        <div
                          className="w-full rounded-md bg-brand-600"
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[10px] text-stone-400">
                        {d.day.slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Ranked QR/Tables */}
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 text-sm font-extrabold text-stone-900">
                Most-Scanned QR Codes / Tables
              </h2>
              {data.scans.scansByTable.length === 0 ? (
                <p className="py-6 text-xs text-stone-400">No data yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.scans.scansByTable.map((t, idx) => {
                    const max = data.scans.scansByTable[0]?.count || 1;
                    const pct = Math.round((t.count / max) * 100);
                    return (
                      <div key={t.label} className="space-y-1 text-xs">
                        <div className="flex justify-between font-semibold">
                          <span>
                            #{idx + 1} · {t.label}
                          </span>
                          <span className="tabular-nums text-brand-700">
                            {t.count} scans
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-stone-100">
                          <div
                            className="h-full rounded-full bg-brand-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Peak Hours */}
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 text-sm font-extrabold text-stone-900">
                Peak Scan Hours (UTC)
              </h2>
              {data.scans.peakHours.length === 0 ? (
                <p className="py-6 text-xs text-stone-400">No data yet.</p>
              ) : (
                <div className="flex items-end gap-2 overflow-x-auto pt-4">
                  {data.scans.peakHours.map((h) => {
                    const max = Math.max(
                      ...data.scans.peakHours.map((x) => x.count),
                      1
                    );
                    const pct = Math.max(10, Math.round((h.count / max) * 100));
                    return (
                      <div
                        key={h.hour}
                        className="flex min-w-[32px] flex-col items-center gap-1"
                      >
                        <span className="text-[10px] font-bold">{h.count}</span>
                        <div className="flex h-24 w-5 items-end rounded bg-stone-100">
                          <div
                            className="w-full rounded bg-stone-800"
                            style={{ height: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[10px] text-stone-400">
                          {h.hour}h
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-2xl border border-stone-200 bg-white px-4 py-3 text-xs text-stone-600">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" />
            <p>{data.notes.scanDisclaimer}</p>
          </div>
        </div>
      )}
    </OwnerShell>
  );
}
