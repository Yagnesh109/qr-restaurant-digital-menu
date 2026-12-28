"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Plus,
  Store,
  ExternalLink,
  BookOpen,
  QrCode,
  UtensilsCrossed,
  Flame,
  ArrowLeft,
  Clock,
  Activity,
} from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { useOwner } from "@/components/owner/OwnerContext";
import {
  EmptyState,
  KpiCard,
  LoadingSkeleton,
} from "@/components/owner/ui";
import { StatusBadge } from "@/components/StatusBadge";
import { formatPrice } from "@/lib/currency";
import { ordersUrl, restaurantUrl } from "@/lib/url-mask";
import type { CurrencyCode, RestaurantSummary } from "@/types/menu";

interface DashboardSummary {
  totalRestaurants: number;
  totalMenus: number;
  liveMenus: number;
  totalScans: number;
  todayOrders: number;
  pendingApprovals: number;
  totalQrCodes: number;
}

interface RecentOrder {
  id: string;
  order_code?: string | null;
  restaurant_id: string;
  restaurant_name: string;
  currency: CurrencyCode;
  table_number: string;
  customer_name?: string | null;
  status: string;
  total_amount: number;
  item_count: number;
  created_at: string;
}

interface RecentActivity {
  id: string;
  restaurant_id: string;
  restaurant_name: string;
  from_status: string | null;
  to_status: string;
  reason: string | null;
  created_at: string;
}

const ORDER_BADGE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800 border-amber-200",
  preparing: "bg-sky-100 text-sky-800 border-sky-200",
  ready: "bg-emerald-100 text-emerald-800 border-emerald-200",
  served: "bg-stone-100 text-stone-700 border-stone-200",
  cancelled: "bg-red-100 text-red-800 border-red-200",
};

export default function OwnerDashboardPage() {
  const {
    user,
    restaurants: ctxRestaurants,
    selectedRestaurant,
    selectedRestaurantId,
    setSelectedRestaurantId,
    loading: ctxLoading,
  } = useOwner();

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [rows, setRows] = useState<RestaurantSummary[]>([]);
  const [recentOrders, setRecentOrders] = useState<RecentOrder[]>([]);
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (ctxLoading) return;
    let active = true;
    const load = async () => {
      setFetching(true);
      setError(null);
      try {
        const qs = selectedRestaurantId
          ? `?restaurantId=${encodeURIComponent(selectedRestaurantId)}`
          : "";
        const res = await fetch(`/api/owner/dashboard${qs}`);
        if (!res.ok) {
          throw new Error("Could not load dashboard summary.");
        }
        const data = await res.json();
        if (!active) return;
        setSummary(data.summary);
        setRows(data.restaurants || []);
        setRecentOrders(data.recentOrders || []);
        setRecentActivity(data.recentActivity || []);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load dashboard."
          );
        }
      } finally {
        if (active) setFetching(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [ctxLoading, selectedRestaurantId]);

  const visibleRestaurants = selectedRestaurantId
    ? rows.filter((r) => r.id === selectedRestaurantId)
    : rows;

  return (
    <OwnerShell breadcrumb={[{ label: "Overview" }, { label: "Dashboard" }]}>
      {/* Welcome Header */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">
              Welcome back, {user?.name || "Owner"}
            </h1>
            {selectedRestaurant && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-0.5 text-xs font-bold text-brand-700">
                <Store className="h-3 w-3" /> {selectedRestaurant.name}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-stone-600">
            {selectedRestaurant
              ? `Showing live overview scoped to ${selectedRestaurant.name}.`
              : "Combined overview across all restaurants you own."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedRestaurant && ctxRestaurants.length > 1 && (
            <button
              type="button"
              onClick={() => setSelectedRestaurantId(null)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> All Restaurants
            </button>
          )}
          <Link
            href="/dashboard/onboarding"
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" /> Add Restaurant
          </Link>
        </div>
      </div>

      {/* Quick Actions Bar */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Link
          href="/dashboard/onboarding"
          className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-3 text-left shadow-sm transition hover:border-brand-300 hover:bg-brand-50/40"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
            <Store className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-stone-900">Add Restaurant</p>
            <p className="truncate text-[11px] text-stone-500">New location</p>
          </div>
        </Link>

        <Link
          href="/dashboard/menus"
          className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-3 text-left shadow-sm transition hover:border-brand-300 hover:bg-brand-50/40"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <BookOpen className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-stone-900">Create Menu</p>
            <p className="truncate text-[11px] text-stone-500">Build or publish</p>
          </div>
        </Link>

        <Link
          href="/dashboard/items"
          className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-3 text-left shadow-sm transition hover:border-brand-300 hover:bg-brand-50/40"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
            <UtensilsCrossed className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-stone-900">Add Menu Item</p>
            <p className="truncate text-[11px] text-stone-500">Update dishes</p>
          </div>
        </Link>

        <Link
          href="/dashboard/qr-codes"
          className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-3 text-left shadow-sm transition hover:border-brand-300 hover:bg-brand-50/40"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <QrCode className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-stone-900">Generate QR</p>
            <p className="truncate text-[11px] text-stone-500">Table & print codes</p>
          </div>
        </Link>
      </div>

      {error && (
        <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {ctxLoading || fetching ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
            <KpiCard
              label={selectedRestaurant ? "Location" : "Restaurants"}
              value={summary?.totalRestaurants ?? 0}
              icon={<Store className="h-4 w-4" />}
            />
            <KpiCard
              label="Total Menus"
              value={summary?.totalMenus ?? 0}
              icon={<BookOpen className="h-4 w-4" />}
            />
            <KpiCard
              label="Live Menus"
              value={summary?.liveMenus ?? 0}
              tone="success"
            />
            <KpiCard
              label="QR Scans"
              value={summary?.totalScans ?? 0}
              tone="brand"
              icon={<QrCode className="h-4 w-4" />}
            />
            <KpiCard
              label="Today's Orders"
              value={summary?.todayOrders ?? 0}
              icon={<Flame className="h-4 w-4" />}
            />
            <KpiCard
              label="Pending Approvals"
              value={summary?.pendingApprovals ?? 0}
              tone={(summary?.pendingApprovals ?? 0) > 0 ? "warning" : "default"}
            />
          </div>

          {/* Restaurant Cards */}
          <div className="mt-8 flex items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold text-stone-900">
              {selectedRestaurant ? "Selected Restaurant" : "Your Restaurants"}
            </h2>
            <Link
              href="/dashboard/restaurants"
              className="text-xs font-bold text-brand-600 hover:text-brand-700"
            >
              Manage all →
            </Link>
          </div>

          <div className="mt-4">
            {visibleRestaurants.length === 0 ? (
              <EmptyState
                icon={<Store className="h-6 w-6" />}
                title="No restaurants yet"
                description="Create your first restaurant profile to submit for approval, build digital menus, and generate QR codes."
                action={
                  <Link
                    href="/dashboard/onboarding"
                    className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-700"
                  >
                    <Plus className="h-4 w-4" /> Create Restaurant Profile
                  </Link>
                }
              />
            ) : (
              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {visibleRestaurants.map((r) => {
                  const subActive =
                    r.subscription_active !== 0 &&
                    r.subscription_active !== false;
                  return (
                    <div
                      key={r.id}
                      className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition hover:border-stone-300"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-3">
                            {r.logo_url ? (
                              <img
                                src={r.logo_url}
                                alt={r.name}
                                className="h-10 w-10 shrink-0 rounded-xl border border-stone-200 object-cover"
                              />
                            ) : (
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-xs font-extrabold text-brand-700">
                                {r.name.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <h3 className="truncate text-base font-extrabold text-stone-900">
                                {r.name}
                              </h3>
                              <p className="truncate text-xs text-stone-500">
                                {r.address}
                              </p>
                            </div>
                          </div>
                          <StatusBadge status={r.status} />
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-stone-50 px-3 py-1.5 font-mono text-[11px] text-stone-600 border border-stone-100">
                          <span className="truncate">/m/{r.slug}</span>
                          <span className="shrink-0 font-semibold">
                            {r.short_code}
                          </span>
                        </div>

                        {!subActive && (
                          <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                            Subscription paused by administrator. Public QR menus
                            are disabled.
                          </div>
                        )}

                        {r.status === "changes_required" && r.review_notes && (
                          <div className="mt-3 rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 text-xs text-orange-900">
                            <strong>Admin Note:</strong> {r.review_notes}
                          </div>
                        )}

                        <div className="mt-4 grid grid-cols-4 gap-2 border-t border-stone-100 pt-3.5 text-center">
                          <div>
                            <p className="text-base font-extrabold text-stone-900 tabular-nums">
                              {r.menu_count}
                            </p>
                            <p className="text-[10px] font-medium text-stone-500">
                              Menus
                            </p>
                          </div>
                          <div>
                            <p className="text-base font-extrabold text-emerald-700 tabular-nums">
                              {r.published_menu_count}
                            </p>
                            <p className="text-[10px] font-medium text-stone-500">
                              Live
                            </p>
                          </div>
                          <div>
                            <p className="text-base font-extrabold text-brand-600 tabular-nums">
                              {r.scan_count}
                            </p>
                            <p className="text-[10px] font-medium text-stone-500">
                              Scans
                            </p>
                          </div>
                          <div>
                            <p className="text-base font-extrabold text-stone-900 tabular-nums">
                              {r.today_order_count ?? 0}
                            </p>
                            <p className="text-[10px] font-medium text-stone-500">
                              Today
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center gap-2 border-t border-stone-100 pt-3.5">
                        {!subActive ? (
                          <span className="inline-flex flex-1 items-center justify-center rounded-xl bg-stone-200 px-3 py-2 text-xs font-bold text-stone-500">
                            Subscription Paused
                          </span>
                        ) : (
                          <>
                            <Link
                              href={restaurantUrl(r.id)}
                              onClick={() => setSelectedRestaurantId(r.id)}
                              className="inline-flex flex-1 items-center justify-center rounded-xl bg-stone-900 px-3 py-2 text-xs font-bold text-white hover:bg-stone-800"
                            >
                              {r.status === "approved"
                                ? "Manage"
                                : "View / Edit"}
                            </Link>
                            <Link
                              href={ordersUrl(r.id)}
                              onClick={() => setSelectedRestaurantId(r.id)}
                              className="inline-flex items-center justify-center rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                            >
                              Orders
                            </Link>
                            {r.status === "approved" &&
                              r.published_menu_count > 0 && (
                                <Link
                                  href={`/m/${r.slug}`}
                                  target="_blank"
                                  className="inline-flex items-center justify-center rounded-xl border border-stone-200 p-2 text-stone-600 hover:bg-stone-100"
                                  title="Open live public menu"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </Link>
                              )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Two-Column Lower Area: Recent Orders + Recent Activity */}
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            {/* Recent Orders */}
            <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-extrabold text-stone-900">
                  <Flame className="h-4 w-4 text-brand-600" /> Recent Orders
                </h2>
                <Link
                  href="/dashboard/orders"
                  className="text-xs font-bold text-brand-600 hover:underline"
                >
                  View live queue →
                </Link>
              </div>
              {recentOrders.length === 0 ? (
                <p className="py-8 text-center text-xs text-stone-500">
                  No orders recorded yet. Orders from QR menus appear here in real time.
                </p>
              ) : (
                <div className="divide-y divide-stone-100">
                  {recentOrders.map((o) => (
                    <div
                      key={o.id}
                      className="flex items-center justify-between gap-3 py-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-stone-900">
                            #{o.order_code || o.id.slice(0, 8).toUpperCase()}
                          </span>
                          <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-bold text-stone-700">
                            Table {o.table_number}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold capitalize ${
                              ORDER_BADGE[o.status] ||
                              "bg-stone-100 text-stone-700 border-stone-200"
                            }`}
                          >
                            {o.status}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-[11px] text-stone-500">
                          {o.restaurant_name} · {o.item_count} item
                          {o.item_count === 1 ? "" : "s"} ·{" "}
                          {new Date(o.created_at).toLocaleString()}
                        </p>
                      </div>
                      <span className="shrink-0 font-bold tabular-nums text-stone-900">
                        {formatPrice(o.total_amount, o.currency || "INR")}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Recent Activity */}
            <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-extrabold text-stone-900">
                  <Activity className="h-4 w-4 text-emerald-600" /> Recent Activity
                </h2>
                <Link
                  href="/dashboard/notifications"
                  className="text-xs font-bold text-brand-600 hover:underline"
                >
                  Notifications →
                </Link>
              </div>
              {recentActivity.length === 0 ? (
                <p className="py-8 text-center text-xs text-stone-500">
                  No status updates or submission activity yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {recentActivity.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-start gap-3 rounded-xl border border-stone-100 bg-stone-50 p-3 text-xs"
                    >
                      <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-stone-400" />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-stone-900">
                          {a.restaurant_name}{" "}
                          <span className="font-normal text-stone-500">
                            moved to
                          </span>{" "}
                          <span className="capitalize text-brand-700">
                            {a.to_status.replace("_", " ")}
                          </span>
                        </p>
                        {a.reason && (
                          <p className="mt-0.5 text-[11px] text-stone-600">
                            {a.reason}
                          </p>
                        )}
                        <p className="mt-1 text-[10px] text-stone-400">
                          {new Date(a.created_at).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </OwnerShell>
  );
}
