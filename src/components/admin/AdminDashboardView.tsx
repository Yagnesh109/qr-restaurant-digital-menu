"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Store,
  CheckCircle2,
  Clock,
  Users,
  BookOpen,
  QrCode,
  ShoppingBag,
  IndianRupee,
  Flag,
  Lock,
  CreditCard,
  RefreshCw,
  ArrowRight,
  TrendingUp,
  Activity,
  ExternalLink,
} from "lucide-react";
import {
  AdminStatusBadge,
  ChartCard,
  DataTable,
  EmptyState,
  KpiCard,
  LoadingSkeleton,
  type DataTableColumn,
} from "@/components/admin/AdminUI";

type PeriodKey = "7d" | "30d" | "12m";
type GrowthSeries = "registrations" | "scans" | "orders";

interface TrendPoint {
  label: string;
  count: number;
}

interface RecentRestaurantRow {
  id: string;
  name: string;
  slug: string;
  status: string;
  subscription_active?: number | boolean;
  owner_name: string;
  owner_email: string;
  created_at: string;
}

interface OverviewResponse {
  period: PeriodKey;
  stats: {
    totalRestaurants: number;
    pendingCount: number;
    activeCount: number;
    suspendedCount: number;
    changesRequiredCount: number;
    subscriptionIssuesCount: number;
    blockedUsersCount: number;
    totalUsers: number;
    totalOwners: number;
    publishedMenusCount: number;
    totalMenusCount: number;
    draftMenusCount: number;
    totalQrCodes: number;
    totalScans: number;
    totalOrders: number;
    openAbuseReports: number;
    hasBillingData: boolean;
    currentPeriodRevenue: number;
  };
  trends: {
    registrations: TrendPoint[];
    scans: TrendPoint[];
    orders: TrendPoint[];
  };
  recentActivity: Array<{
    id: string;
    actor_email: string | null;
    action: string;
    target_type: string;
    reason: string | null;
    created_at: string;
  }>;
  recentRestaurants: RecentRestaurantRow[];
}

function InteractiveGrowthChart({
  data,
  barColor,
  emptyLabel,
}: {
  data: TrendPoint[];
  barColor: string;
  emptyLabel: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.count));
  const total = data.reduce((sum, d) => sum + d.count, 0);

  if (total === 0) {
    return (
      <div className="flex h-52 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 text-center">
        <TrendingUp className="mb-2 h-6 w-6 text-slate-300" />
        <p className="text-xs font-medium text-slate-500">{emptyLabel}</p>
      </div>
    );
  }

  const labelStep = data.length > 14 ? 5 : 1;

  return (
    <div className="w-full min-w-[320px]">
      <div className="flex h-52 items-end gap-1.5 border-b border-slate-200 px-1 pb-1">
        {data.map((point, idx) => {
          const heightPct = Math.max(point.count > 0 ? 10 : 2, (point.count / max) * 100);
          return (
            <div
              key={`${point.label}-${idx}`}
              className="group relative flex h-full flex-1 flex-col items-center justify-end"
            >
              <div className="pointer-events-none absolute -top-7 z-10 hidden whitespace-nowrap rounded-md bg-[#0B1228] px-2 py-1 text-[10px] font-semibold text-white shadow group-hover:block">
                {point.label}: {point.count}
              </div>
              <div
                style={{ height: `${heightPct}%` }}
                className={`w-full max-w-[36px] rounded-t-md transition-all duration-200 ${
                  point.count > 0 ? `${barColor} group-hover:opacity-85` : "bg-slate-200/60"
                }`}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex items-center justify-between gap-1 px-1">
        {data.map((point, idx) => (
          <span
            key={`lbl-${point.label}-${idx}`}
            className="flex-1 truncate text-center text-[10px] font-medium text-slate-500"
          >
            {idx % labelStep === 0 || idx === data.length - 1 ? point.label : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

function SplitMetricBar({
  title,
  leftLabel,
  leftValue,
  leftColor,
  rightLabel,
  rightValue,
  rightColor,
}: {
  title: string;
  leftLabel: string;
  leftValue: number;
  leftColor: string;
  rightLabel: string;
  rightValue: number;
  rightColor: string;
}) {
  const total = Math.max(1, leftValue + rightValue);
  const leftPct = Math.round((leftValue / total) * 100);
  const rightPct = leftValue + rightValue === 0 ? 0 : 100 - leftPct;

  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
          {title}
        </p>
        <span className="text-xs font-bold text-slate-900">{leftValue + rightValue} total</span>
      </div>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200/80">
        <div
          style={{ width: `${leftPct}%` }}
          className={`${leftColor} transition-all duration-300`}
        />
        <div
          style={{ width: `${rightPct}%` }}
          className={`${rightColor} transition-all duration-300`}
        />
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
        <span className="flex items-center gap-1.5 font-medium text-slate-700">
          <span className={`h-2.5 w-2.5 rounded-full ${leftColor}`} />
          {leftLabel}: <strong>{leftValue}</strong> ({leftPct}%)
        </span>
        <span className="flex items-center gap-1.5 font-medium text-slate-700">
          <span className={`h-2.5 w-2.5 rounded-full ${rightColor}`} />
          {rightLabel}: <strong>{rightValue}</strong> ({rightPct}%)
        </span>
      </div>
    </div>
  );
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatRelative(dateStr: string): string {
  const diffMs = Date.now() - new Date(dateStr).getTime();
  if (Number.isNaN(diffMs) || diffMs < 0) return "just now";
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function AdminDashboardView({
  onNavigateTab,
}: {
  onNavigateTab?: (tab: "restaurants" | "abuse" | "analytics") => void;
}) {
  const [period, setPeriod] = useState<PeriodKey>("30d");
  const [growthSeries, setGrowthSeries] = useState<GrowthSeries>("registrations");
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (p: PeriodKey, isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await fetch(`/api/admin/overview?period=${p}`);
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load(period);
  }, [period, load]);

  if (loading && !data) {
    return (
      <div className="space-y-5">
        <div className="h-14 animate-pulse rounded-xl bg-white shadow-sm" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-white shadow-sm" />
          ))}
        </div>
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  const stats = data?.stats;
  if (!stats || !data) {
    return (
      <EmptyState
        icon={<Activity className="h-6 w-6" />}
        title="Unable to load dashboard"
        description="Please click refresh or try again shortly."
      />
    );
  }

  const goTab = (tab: "restaurants" | "abuse" | "analytics") => {
    if (onNavigateTab) onNavigateTab(tab);
  };

  const restaurantColumns: DataTableColumn<RecentRestaurantRow>[] = [
    {
      key: "restaurant",
      header: "Restaurant",
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-semibold text-slate-900">{row.name}</p>
          <p className="truncate text-xs text-slate-500">/{row.slug}</p>
        </div>
      ),
    },
    {
      key: "owner",
      header: "Owner",
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-slate-800">{row.owner_name}</p>
          <p className="truncate text-xs text-slate-500">{row.owner_email}</p>
        </div>
      ),
    },
    {
      key: "date",
      header: "Registration Date",
      render: (row) => (
        <span className="text-xs text-slate-600">{formatDate(row.created_at)}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <AdminStatusBadge status={row.status} />,
    },
    {
      key: "subscription",
      header: "Subscription",
      render: (row) => {
        const active = row.subscription_active !== 0 && row.subscription_active !== false;
        return (
          <AdminStatusBadge
            status={active ? "active" : "inactive"}
            label={active ? "Active" : "Inactive"}
          />
        );
      },
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: () => (
        <Link
          href="/admin?tab=restaurants"
          onClick={() => goTab("restaurants")}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
        >
          Manage <ExternalLink className="h-3 w-3" />
        </Link>
      ),
    },
  ];

  const growthSeriesMeta: Record<
    GrowthSeries,
    { label: string; color: string; empty: string }
  > = {
    registrations: {
      label: "Registrations",
      color: "bg-gradient-to-t from-[#1D4ED8] to-[#38BDF8]",
      empty: "No restaurant registrations in this period.",
    },
    scans: {
      label: "QR Scans",
      color: "bg-gradient-to-t from-[#5B21B6] to-[#A78BFA]",
      empty: "No QR scans recorded in this period.",
    },
    orders: {
      label: "Orders",
      color: "bg-gradient-to-t from-[#059669] to-[#34D399]",
      empty: "No customer orders recorded in this period.",
    },
  };

  return (
    <div className="space-y-5">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-5 py-4 shadow-sm">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Welcome back, Meera!
          </h2>
          <p className="text-xs text-slate-500">
            Here&apos;s what&apos;s happening across your platform.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            {(
              [
                { key: "7d", label: "7 Days" },
                { key: "30d", label: "30 Days" },
                { key: "12m", label: "12 Months" },
              ] as Array<{ key: PeriodKey; label: string }>
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setPeriod(opt.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  period === opt.key
                    ? "bg-gradient-to-r from-[#06B6D4] via-[#2563EB] to-[#6366F1] text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => load(period, true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* TOP KPI CARDS (4 per row on desktop) */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Restaurants"
          value={stats.totalRestaurants}
          helper={`${stats.suspendedCount} suspended`}
          tone="primary"
          icon={<Store className="h-5 w-5" />}
          onClick={() => goTab("restaurants")}
        />
        <KpiCard
          label="Active Restaurants"
          value={stats.activeCount}
          helper="Approved & live"
          tone="success"
          icon={<CheckCircle2 className="h-5 w-5" />}
          onClick={() => goTab("restaurants")}
        />
        <KpiCard
          label="Pending Approvals"
          value={stats.pendingCount}
          helper={`${stats.changesRequiredCount} changes requested`}
          tone="warning"
          icon={<Clock className="h-5 w-5" />}
          onClick={() => goTab("restaurants")}
        />
        <KpiCard
          label="Total Restaurant Owners"
          value={stats.totalOwners}
          helper={`${stats.totalUsers} total platform users`}
          tone="violet"
          icon={<Users className="h-5 w-5" />}
        />

        <KpiCard
          label="Published Menus"
          value={stats.publishedMenusCount}
          helper={`${stats.draftMenusCount} unpublished`}
          tone="cyan"
          icon={<BookOpen className="h-5 w-5" />}
        />
        <KpiCard
          label="Total QR Scans"
          value={stats.totalScans.toLocaleString()}
          helper={`${stats.totalQrCodes} active QR codes`}
          tone="primary"
          icon={<QrCode className="h-5 w-5" />}
          onClick={() => goTab("analytics")}
        />
        <KpiCard
          label="Total Orders"
          value={stats.totalOrders.toLocaleString()}
          helper="Customer dine-in orders"
          tone="success"
          icon={<ShoppingBag className="h-5 w-5" />}
          onClick={() => goTab("analytics")}
        />
        {stats.hasBillingData ? (
          <KpiCard
            label="Total Platform Revenue"
            value={`₹${stats.currentPeriodRevenue.toLocaleString()}`}
            helper="Current billing period"
            tone="violet"
            icon={<IndianRupee className="h-5 w-5" />}
          />
        ) : (
          <KpiCard
            label="Platform Revenue"
            value="—"
            helper="No billing data connected yet"
            tone="default"
            icon={<IndianRupee className="h-5 w-5" />}
          />
        )}
      </div>

      {/* SECTION 5: PENDING ACTIONS (compact high-visibility action cards) */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Link
          href="/admin?tab=restaurants"
          onClick={() => goTab("restaurants")}
          className="group flex items-center justify-between rounded-xl border border-orange-200 bg-white p-4 shadow-sm transition-all hover:border-orange-400 hover:shadow-md"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
              <Clock className="h-5 w-5" />
            </span>
            <div>
              <p className="text-lg font-bold leading-tight text-slate-900">
                {stats.pendingCount}
              </p>
              <p className="text-xs font-medium text-slate-500">
                Pending Approvals
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 group-hover:translate-x-0.5 group-hover:text-orange-600" />
        </Link>

        <Link
          href="/admin?tab=abuse"
          onClick={() => goTab("abuse")}
          className="group flex items-center justify-between rounded-xl border border-rose-200 bg-white p-4 shadow-sm transition-all hover:border-rose-400 hover:shadow-md"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <Flag className="h-5 w-5" />
            </span>
            <div>
              <p className="text-lg font-bold leading-tight text-slate-900">
                {stats.openAbuseReports}
              </p>
              <p className="text-xs font-medium text-slate-500">
                Open Abuse Reports
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 group-hover:translate-x-0.5 group-hover:text-rose-600" />
        </Link>

        <Link
          href="/admin/restaurant-owners"
          className="group flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:border-slate-400 hover:shadow-md"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Lock className="h-5 w-5" />
            </span>
            <div>
              <p className="text-lg font-bold leading-tight text-slate-900">
                {stats.blockedUsersCount}
              </p>
              <p className="text-xs font-medium text-slate-500">
                Blocked Accounts
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 group-hover:translate-x-0.5 group-hover:text-slate-700" />
        </Link>

        <Link
          href="/admin?tab=restaurants"
          onClick={() => goTab("restaurants")}
          className="group flex items-center justify-between rounded-xl border border-violet-200 bg-white p-4 shadow-sm transition-all hover:border-violet-400 hover:shadow-md"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
              <CreditCard className="h-5 w-5" />
            </span>
            <div>
              <p className="text-lg font-bold leading-tight text-slate-900">
                {stats.subscriptionIssuesCount}
              </p>
              <p className="text-xs font-medium text-slate-500">
                Payment / Sub Issues
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 group-hover:translate-x-0.5 group-hover:text-violet-600" />
        </Link>
      </div>

      {/* SECTION 1 & SECTION 2: PLATFORM GROWTH + PLATFORM PERFORMANCE */}
      <div className="grid gap-5 lg:grid-cols-12">
        <ChartCard
          className="lg:col-span-7"
          title="Platform Growth"
          subtitle={`Interactive trend for the last ${
            period === "7d" ? "7 days" : period === "30d" ? "30 days" : "12 months"
          }`}
          action={
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              {(["registrations", "scans", "orders"] as GrowthSeries[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setGrowthSeries(key)}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                    growthSeries === key
                      ? "bg-white text-blue-700 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {growthSeriesMeta[key].label}
                </button>
              ))}
            </div>
          }
        >
          <InteractiveGrowthChart
            data={data.trends[growthSeries]}
            barColor={growthSeriesMeta[growthSeries].color}
            emptyLabel={growthSeriesMeta[growthSeries].empty}
          />
        </ChartCard>

        <ChartCard
          className="lg:col-span-5"
          title="Platform Performance"
          subtitle="Live operational health ratios"
        >
          <div className="space-y-4">
            <SplitMetricBar
              title="Active vs Suspended Restaurants"
              leftLabel="Active"
              leftValue={stats.activeCount}
              leftColor="bg-emerald-500"
              rightLabel="Suspended"
              rightValue={stats.suspendedCount}
              rightColor="bg-rose-500"
            />
            <SplitMetricBar
              title="Published vs Unpublished Menus"
              leftLabel="Published"
              leftValue={stats.publishedMenusCount}
              leftColor="bg-[#2563EB]"
              rightLabel="Unpublished"
              rightValue={stats.draftMenusCount}
              rightColor="bg-slate-400"
            />
            {stats.hasBillingData ? (
              <SplitMetricBar
                title="Successful vs Failed Payments"
                leftLabel="Successful"
                leftValue={0}
                leftColor="bg-emerald-500"
                rightLabel="Failed"
                rightValue={0}
                rightColor="bg-rose-500"
              />
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-3 text-xs text-slate-500">
                <strong className="text-slate-700">Payments:</strong> Payment breakdown
                will appear here once billing integration is connected.
              </div>
            )}
          </div>
        </ChartCard>
      </div>

      {/* SECTION 3 & SECTION 4: RECENT RESTAURANTS + RECENT ACTIVITIES */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-2.5 lg:col-span-8">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-semibold text-slate-900">
              Recent Restaurants
            </h3>
            <Link
              href="/admin?tab=restaurants"
              onClick={() => goTab("restaurants")}
              className="text-xs font-semibold text-[#2563EB] hover:underline"
            >
              View all →
            </Link>
          </div>
          <DataTable
            columns={restaurantColumns}
            data={data.recentRestaurants || []}
            rowKey={(row) => row.id}
            emptyState={
              <EmptyState
                icon={<Store className="h-6 w-6" />}
                title="No restaurants registered yet"
              />
            }
          />
        </div>

        <ChartCard
          className="lg:col-span-4"
          title="Recent Activities"
          subtitle="Latest platform events"
        >
          {data.recentActivity.length === 0 ? (
            <EmptyState
              icon={<Activity className="h-6 w-6" />}
              title="No recent activities"
              description="New events will appear here automatically."
            />
          ) : (
            <ol className="relative space-y-4 border-l border-slate-200 pl-4">
              {data.recentActivity.slice(0, 7).map((item) => (
                <li key={item.id} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-[#2563EB] ring-4 ring-white"
                  />
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold capitalize text-slate-900">
                        {item.action.replace(/\./g, " ")}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {item.actor_email || "System"}
                        {item.reason ? ` — ${item.reason}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 text-[10px] font-medium text-slate-400">
                      {formatRelative(item.created_at)}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </ChartCard>
      </div>
    </div>
  );
}
