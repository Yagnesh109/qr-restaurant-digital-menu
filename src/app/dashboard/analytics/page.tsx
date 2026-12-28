"use client";

import { useCallback, useEffect, useState } from "react";
import { BarChart3, Info, QrCode, ShoppingBag, Receipt } from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { useOwner } from "@/components/owner/OwnerContext";
import {
  KpiCard,
  LoadingSkeleton,
  PageHeader,
  RestaurantContextRequired,
} from "@/components/owner/ui";
import { formatPrice } from "@/lib/currency";
import type { CurrencyCode } from "@/types/menu";

interface AnalyticsResponse {
  restaurantName: string;
  currency: CurrencyCode;
  range: { days: number; from: string; to: string };
  scans: {
    totalScans: number;
    scansByDay: Array<{ day: string; count: number }>;
  };
  orders: {
    totalOrders: number;
    activeOrServedOrders: number;
    cancelledOrders: number;
    recordedOrderTotal: number;
    averageOrderValue: number;
    ordersByDay: Array<{ day: string; count: number; total: number }>;
    statusBreakdown: Array<{ status: string; count: number }>;
  };
  notes: { revenueDisclaimer: string; scanDisclaimer: string };
}

export default function RestaurantAnalyticsPage() {
  const { selectedRestaurantId, selectedRestaurant } = useOwner();
  const [days, setDays] = useState(30);
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!selectedRestaurantId) {
      setData(null);
      return;
    }
    setLoading(true);
    try {
      const p = new URLSearchParams({ restaurantId: selectedRestaurantId });
      if (customFrom && customTo) {
        p.set("from", customFrom);
        p.set("to", customTo);
      } else {
        p.set("days", String(days));
      }
      const res = await fetch(`/api/owner/analytics?${p.toString()}`);
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [selectedRestaurantId, days, customFrom, customTo]);

  useEffect(() => {
    load();
  }, [load]);

  const currency = data?.currency || (selectedRestaurant?.currency as CurrencyCode) || "INR";

  return (
    <OwnerShell
      breadcrumb={[
        { label: "Analytics" },
        { label: "Restaurant Analytics" },
      ]}
    >
      <PageHeader
        title="Restaurant Analytics"
        subtitle={
          selectedRestaurant
            ? `Performance metrics scoped exclusively to ${selectedRestaurant.name}.`
            : "QR scan and order insights for your selected restaurant."
        }
        actions={
          selectedRestaurantId ? (
            <div className="flex flex-wrap items-center gap-2">
              {[7, 30, 90].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setCustomFrom("");
                    setCustomTo("");
                    setDays(d);
                  }}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                    !customFrom && days === d
                      ? "bg-stone-900 text-white"
                      : "border border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                  }`}
                >
                  {d}d
                </button>
              ))}
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                aria-label="Start date"
                className="rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                aria-label="End date"
                className="rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
          ) : null
        }
      />

      {!selectedRestaurantId ? (
        <RestaurantContextRequired featureName="Restaurant Analytics" />
      ) : loading || !data ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiCard
              label="Total QR Scans"
              value={data.scans.totalScans}
              hint="All scan events (not unique visitors)"
              tone="brand"
              icon={<QrCode className="h-4 w-4" />}
            />
            <KpiCard
              label="Order Volume"
              value={data.orders.activeOrServedOrders}
              hint={`${data.orders.cancelledOrders} cancelled excluded`}
              icon={<ShoppingBag className="h-4 w-4" />}
            />
            <KpiCard
              label="Average Order Value"
              value={formatPrice(data.orders.averageOrderValue, currency)}
              hint="Based on recorded orders"
              icon={<BarChart3 className="h-4 w-4" />}
            />
            <KpiCard
              label="Recorded Order Totals"
              value={formatPrice(data.orders.recordedOrderTotal, currency)}
              hint="Not settled payment revenue"
              tone="success"
              icon={<Receipt className="h-4 w-4" />}
            />
          </div>

          {/* Trend Charts */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-extrabold text-stone-900">
                Daily QR Scans ({data.range.from} → {data.range.to})
              </h2>
              {data.scans.scansByDay.length === 0 ? (
                <p className="py-10 text-center text-xs text-stone-400">
                  No QR scan events recorded in this date range.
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
                        className="flex min-w-[38px] flex-col items-center gap-1"
                      >
                        <span className="text-[10px] font-bold text-stone-700">
                          {d.count}
                        </span>
                        <div className="flex h-28 w-5 items-end rounded bg-stone-100">
                          <div
                            className="w-full rounded bg-brand-600"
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

            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-extrabold text-stone-900">
                Daily Orders ({data.range.from} → {data.range.to})
              </h2>
              {data.orders.ordersByDay.length === 0 ? (
                <p className="py-10 text-center text-xs text-stone-400">
                  No orders recorded in this date range.
                </p>
              ) : (
                <div className="mt-4 flex items-end gap-2 overflow-x-auto pt-4">
                  {data.orders.ordersByDay.map((d) => {
                    const max = Math.max(
                      ...data.orders.ordersByDay.map((x) => x.count),
                      1
                    );
                    const pct = Math.max(10, Math.round((d.count / max) * 100));
                    return (
                      <div
                        key={d.day}
                        className="flex min-w-[38px] flex-col items-center gap-1"
                      >
                        <span className="text-[10px] font-bold text-stone-700">
                          {d.count}
                        </span>
                        <div className="flex h-28 w-5 items-end rounded bg-stone-100">
                          <div
                            className="w-full rounded bg-emerald-600"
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
          </div>

          {/* Order Status Breakdown */}
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-extrabold text-stone-900">
              Order Status Breakdown
            </h2>
            {data.orders.statusBreakdown.length === 0 ? (
              <p className="mt-3 text-xs text-stone-400">No orders yet.</p>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                {data.orders.statusBreakdown.map((s) => (
                  <div
                    key={s.status}
                    className="rounded-xl border border-stone-100 bg-stone-50 p-3 text-center"
                  >
                    <p className="text-xl font-extrabold text-stone-900 tabular-nums">
                      {s.count}
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold capitalize text-stone-500">
                      {s.status}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-start gap-2.5 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
            <p>{data.notes.revenueDisclaimer}</p>
          </div>
        </div>
      )}
    </OwnerShell>
  );
}
