"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  LineChart,
  QrCode,
  ShoppingBag,
  Store,
  Users,
  BookOpen,
  Download,
  CheckCircle2,
  Ban,
  Clock,
  XCircle,
  TrendingUp,
} from "lucide-react";
import {
  AdminStatusBadge,
  ChartCard,
  DataTable,
  EmptyState,
  FilterBar,
  KpiCard,
  LoadingSkeleton,
  useToast,
  type DataTableColumn,
} from "@/components/admin/AdminUI";

type AnalyticsTab = "platform" | "growth" | "scans" | "orders";

interface TrendPoint {
  label: string;
  count: number;
}

interface AnalyticsPayload {
  summary: {
    totalRestaurants: number;
    activeRestaurants: number;
    suspendedRestaurants: number;
    pendingRestaurants: number;
    totalOwners: number;
    publishedMenus: number;
    totalScans: number;
    todayScans: number;
    monthScans: number;
    totalOrders: number;
    pendingOrders: number;
    completedOrders: number;
    cancelledOrders: number;
  };
  trends: {
    registrations7d: TrendPoint[];
    scans7d: TrendPoint[];
    orders7d: TrendPoint[];
  };
  restaurants: Array<{
    id: string;
    name: string;
    slug: string;
    status: string;
    menu_count: number;
    scan_count: number;
    created_at: string;
  }>;
  qrCodes: Array<{
    id: string;
    short_code: string;
    table_label: string;
    restaurant_name: string;
    menu_name: string;
    total_scans: number;
    last_scanned: string | null;
  }>;
  orderStatsByRestaurant: Array<{
    id: string;
    restaurant_name: string;
    total_orders: number;
    completed_orders: number;
    cancelled_orders: number;
    order_volume: number;
  }>;
}

function BarTrend({ data, color }: { data: TrendPoint[]; color: string }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <div className="w-full min-w-[260px]">
      <div className="flex h-44 items-end gap-2 border-b border-slate-200 px-1 pb-1">
        {data.map((pt, i) => (
          <div key={i} className="group relative flex h-full flex-1 flex-col items-center justify-end">
            <span className="pointer-events-none absolute -top-6 hidden rounded bg-[#0B1228] px-1.5 py-0.5 text-[10px] font-semibold text-white group-hover:block">
              {pt.count}
            </span>
            <div
              style={{ height: `${Math.max(pt.count > 0 ? 10 : 3, (pt.count / max) * 100)}%` }}
              className={`w-full max-w-[36px] rounded-t-md ${pt.count > 0 ? color : "bg-slate-200/70"}`}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[10px] font-medium text-slate-500">
        {data.map((pt, i) => (
          <span key={i} className="flex-1 text-center">{pt.label}</span>
        ))}
      </div>
    </div>
  );
}

function formatDate(d: string | null): string {
  if (!d) return "Never";
  const parsed = new Date(d);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export default function PlatformAnalyticsPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<AnalyticsTab>("platform");
  const [restaurantFilter, setRestaurantFilter] = useState("all");
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/analytics?restaurantId=${encodeURIComponent(restaurantFilter)}`);
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [restaurantFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const exportCsv = () => {
    if (!data) return;
    const rows = [
      ["Restaurant", "Status", "Menus", "QR Scans"],
      ...data.restaurants.map((r) => [r.name, r.status, String(r.menu_count), String(r.scan_count)]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "menupulse-analytics.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Analytics CSV exported");
  };

  const tabs: Array<{ key: AnalyticsTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { key: "platform", label: "Platform Analytics", icon: BarChart3 },
    { key: "growth", label: "Restaurant Growth", icon: LineChart },
    { key: "scans", label: "QR Scan Analytics", icon: QrCode },
    { key: "orders", label: "Order Analytics", icon: ShoppingBag },
  ];

  const qrCols: DataTableColumn<AnalyticsPayload["qrCodes"][number]>[] = [
    { key: "restaurant", header: "Restaurant", render: (r) => <span className="font-semibold text-slate-900">{r.restaurant_name}</span> },
    { key: "menu", header: "Menu", render: (r) => r.menu_name },
    { key: "qr", header: "QR Code", render: (r) => <span className="font-mono text-xs">{r.short_code} ({r.table_label})</span> },
    { key: "scans", header: "Total Scans", align: "center", render: (r) => <span className="font-bold text-blue-700">{r.total_scans}</span> },
    { key: "last", header: "Last Scanned", render: (r) => <span className="text-xs text-slate-500">{formatDate(r.last_scanned)}</span> },
  ];

  const orderCols: DataTableColumn<AnalyticsPayload["orderStatsByRestaurant"][number]>[] = [
    { key: "restaurant", header: "Restaurant", render: (r) => <span className="font-semibold text-slate-900">{r.restaurant_name}</span> },
    { key: "total", header: "Total Orders", align: "center", render: (r) => <span className="font-bold">{r.total_orders}</span> },
    { key: "completed", header: "Completed", align: "center", render: (r) => <span className="text-emerald-700 font-semibold">{r.completed_orders}</span> },
    { key: "cancelled", header: "Cancelled", align: "center", render: (r) => <span className="text-rose-600 font-semibold">{r.cancelled_orders}</span> },
    { key: "volume", header: "Order Volume", align: "right", render: (r) => <span className="font-semibold">₹{r.order_volume.toLocaleString()}</span> },
  ];

  const growthCols: DataTableColumn<AnalyticsPayload["restaurants"][number]>[] = [
    { key: "name", header: "Restaurant", render: (r) => <span className="font-semibold text-slate-900">{r.name}</span> },
    { key: "status", header: "Status", render: (r) => <AdminStatusBadge status={r.status} /> },
    { key: "menus", header: "Menus", align: "center", render: (r) => r.menu_count },
    { key: "scans", header: "QR Scans", align: "center", render: (r) => <span className="font-bold text-blue-700">{r.scan_count}</span> },
    { key: "joined", header: "Registered", render: (r) => <span className="text-xs text-slate-500">{formatDate(r.created_at)}</span> },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Platform Analytics
          </h2>
          <p className="text-xs text-slate-500">
            Deep insights into restaurant growth, QR scan activity, and dine-in orders.
          </p>
        </div>

        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </button>
      </div>

      {/* Four Visible Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Analytics sections"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={`flex flex-1 min-w-[165px] items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                active
                  ? "bg-gradient-to-r from-[#06B6D4] via-[#2563EB] to-[#6366F1] text-white shadow-md shadow-blue-600/20"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Global Restaurant Filter */}
      <FilterBar>
        <div className="flex items-center gap-2 text-xs">
          <label htmlFor="analytics-restaurant-filter" className="font-semibold text-slate-600">
            Restaurant:
          </label>
          <select
            id="analytics-restaurant-filter"
            value={restaurantFilter}
            onChange={(e) => setRestaurantFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
          >
            <option value="all">All Restaurants</option>
            {data?.restaurants.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
        </div>
        <span className="text-xs text-slate-500">Showing live 7-day &amp; cumulative metrics</span>
      </FilterBar>

      {loading && !data ? (
        <LoadingSkeleton rows={6} />
      ) : !data ? (
        <EmptyState title="Unable to load analytics" />
      ) : (
        <>
          {/* TAB 1: PLATFORM ANALYTICS */}
          {activeTab === "platform" && (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <KpiCard label="Total Restaurants" value={data.summary.totalRestaurants} tone="primary" icon={<Store className="h-5 w-5" />} />
                <KpiCard label="Total Owners" value={data.summary.totalOwners} tone="violet" icon={<Users className="h-5 w-5" />} />
                <KpiCard label="Published Menus" value={data.summary.publishedMenus} tone="cyan" icon={<BookOpen className="h-5 w-5" />} />
                <KpiCard label="Total QR Scans" value={data.summary.totalScans} tone="success" icon={<QrCode className="h-5 w-5" />} />
                <KpiCard label="Total Orders" value={data.summary.totalOrders} tone="warning" icon={<ShoppingBag className="h-5 w-5" />} />
              </div>
              <div className="grid gap-5 lg:grid-cols-2">
                <ChartCard title="QR Scans (Last 7 Days)">
                  <BarTrend data={data.trends.scans7d} color="bg-gradient-to-t from-[#1D4ED8] to-[#38BDF8]" />
                </ChartCard>
                <ChartCard title="Orders (Last 7 Days)">
                  <BarTrend data={data.trends.orders7d} color="bg-gradient-to-t from-[#059669] to-[#34D399]" />
                </ChartCard>
              </div>
            </div>
          )}

          {/* TAB 2: RESTAURANT GROWTH */}
          {activeTab === "growth" && (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <KpiCard label="New Registrations (7d)" value={data.trends.registrations7d.reduce((a, b) => a + b.count, 0)} tone="primary" icon={<TrendingUp className="h-5 w-5" />} />
                <KpiCard label="Active Restaurants" value={data.summary.activeRestaurants} tone="success" icon={<CheckCircle2 className="h-5 w-5" />} />
                <KpiCard label="Suspended Restaurants" value={data.summary.suspendedRestaurants} tone="danger" icon={<Ban className="h-5 w-5" />} />
                <KpiCard label="Pending Review" value={data.summary.pendingRestaurants} tone="warning" icon={<Clock className="h-5 w-5" />} />
              </div>
              <ChartCard title="Daily Registrations (Last 7 Days)">
                <BarTrend data={data.trends.registrations7d} color="bg-gradient-to-t from-[#5B21B6] to-[#A78BFA]" />
              </ChartCard>
              <DataTable columns={growthCols} data={data.restaurants} rowKey={(r) => r.id} />
            </div>
          )}

          {/* TAB 3: QR SCAN ANALYTICS */}
          {activeTab === "scans" && (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <KpiCard label="Total QR Scans" value={data.summary.totalScans} tone="primary" icon={<QrCode className="h-5 w-5" />} />
                <KpiCard label="Today's Scans" value={data.summary.todayScans} tone="success" icon={<TrendingUp className="h-5 w-5" />} />
                <KpiCard label="This Month's Scans" value={data.summary.monthScans} tone="cyan" icon={<BarChart3 className="h-5 w-5" />} />
              </div>
              <ChartCard title="Daily Scan Trends (Last 7 Days)">
                <BarTrend data={data.trends.scans7d} color="bg-gradient-to-t from-[#0284C7] to-[#38BDF8]" />
              </ChartCard>
              <DataTable columns={qrCols} data={data.qrCodes} rowKey={(q) => q.id} emptyState={<EmptyState icon={<QrCode className="h-6 w-6" />} title="No QR codes found" />} />
            </div>
          )}

          {/* TAB 4: ORDER ANALYTICS */}
          {activeTab === "orders" && (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <KpiCard label="Total Orders" value={data.summary.totalOrders} tone="primary" icon={<ShoppingBag className="h-5 w-5" />} />
                <KpiCard label="Pending Orders" value={data.summary.pendingOrders} tone="warning" icon={<Clock className="h-5 w-5" />} />
                <KpiCard label="Completed Orders" value={data.summary.completedOrders} tone="success" icon={<CheckCircle2 className="h-5 w-5" />} />
                <KpiCard label="Cancelled Orders" value={data.summary.cancelledOrders} tone="danger" icon={<XCircle className="h-5 w-5" />} />
              </div>
              <ChartCard title="Order Trends (Last 7 Days)">
                <BarTrend data={data.trends.orders7d} color="bg-gradient-to-t from-[#059669] to-[#34D399]" />
              </ChartCard>
              <DataTable columns={orderCols} data={data.orderStatsByRestaurant} rowKey={(o) => o.id} emptyState={<EmptyState icon={<ShoppingBag className="h-6 w-6" />} title="No orders recorded yet" />} />
            </div>
          )}
        </>
      )}
    </div>
  );
}
