"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Plus,
  Search,
  Store,
  LayoutGrid,
  List,
  ExternalLink,
  Settings,
} from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { useOwner } from "@/components/owner/OwnerContext";
import {
  EmptyState,
  LoadingSkeleton,
  PageHeader,
} from "@/components/owner/ui";
import { StatusBadge } from "@/components/StatusBadge";
import { restaurantUrl } from "@/lib/url-mask";

export default function MyRestaurantsPage() {
  const { restaurants, loading, setSelectedRestaurantId } = useOwner();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [subFilter, setSubFilter] = useState<"all" | "active" | "paused">("all");
  const [view, setView] = useState<"cards" | "table">("cards");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return restaurants.filter((r) => {
      if (q && !`${r.name} ${r.address} ${r.slug}`.toLowerCase().includes(q)) {
        return false;
      }
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      const isSubActive =
        r.subscription_active !== 0 && r.subscription_active !== false;
      if (subFilter === "active" && !isSubActive) return false;
      if (subFilter === "paused" && isSubActive) return false;
      return true;
    });
  }, [restaurants, search, statusFilter, subFilter]);

  return (
    <OwnerShell
      breadcrumb={[
        { label: "My Business" },
        { label: "My Restaurants" },
      ]}
    >
      <PageHeader
        title="My Restaurants"
        subtitle="View, filter, and manage all restaurants owned by your account."
        actions={
          <Link
            href="/dashboard/onboarding"
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" /> Add Restaurant
          </Link>
        }
      />

      {/* Search & Filters */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 shadow-sm">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, address, or slug..."
              className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-brand-500 focus:bg-white"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by approval status"
            className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700"
          >
            <option value="all">All Statuses</option>
            <option value="approved">Approved</option>
            <option value="pending">Pending</option>
            <option value="changes_required">Changes Required</option>
            <option value="rejected">Rejected</option>
            <option value="suspended">Suspended</option>
          </select>
          <select
            value={subFilter}
            onChange={(e) =>
              setSubFilter(e.target.value as "all" | "active" | "paused")
            }
            aria-label="Filter by subscription state"
            className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700"
          >
            <option value="all">All Subscriptions</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
          </select>
        </div>

        <div className="flex items-center rounded-xl border border-stone-200 bg-stone-50 p-0.5">
          <button
            type="button"
            onClick={() => setView("cards")}
            aria-label="Card view"
            className={`rounded-lg p-1.5 ${
              view === "cards"
                ? "bg-white text-stone-900 shadow-sm"
                : "text-stone-400 hover:text-stone-700"
            }`}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setView("table")}
            aria-label="Table view"
            className={`rounded-lg p-1.5 ${
              view === "table"
                ? "bg-white text-stone-900 shadow-sm"
                : "text-stone-400 hover:text-stone-700"
            }`}
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : restaurants.length === 0 ? (
        <EmptyState
          icon={<Store className="h-6 w-6" />}
          title="No restaurants yet"
          description="Add your first restaurant profile to start creating digital menus and QR codes."
          action={
            <Link
              href="/dashboard/onboarding"
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-700"
            >
              <Plus className="h-4 w-4" /> Add Restaurant
            </Link>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" />}
          title="No matching restaurants"
          description="Try clearing your search or adjusting the status filters above."
        />
      ) : view === "cards" ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((r) => (
            <div
              key={r.id}
              className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-3">
                    {r.logo_url ? (
                      <img
                        src={r.logo_url}
                        alt={r.name}
                        className="h-11 w-11 shrink-0 rounded-xl border border-stone-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-xs font-extrabold text-brand-700">
                        {r.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-extrabold text-stone-900">
                        {r.name}
                      </h2>
                      <p className="truncate text-xs text-stone-500">
                        {r.address}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={r.status} />
                </div>

                {r.status === "changes_required" && r.review_notes && (
                  <div className="mt-3 rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 text-xs text-orange-900">
                    <strong>Requested changes:</strong> {r.review_notes}
                  </div>
                )}

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-stone-50 p-3 text-center text-xs">
                  <div>
                    <p className="font-extrabold text-stone-900 tabular-nums">
                      {r.menu_count}
                    </p>
                    <p className="text-[10px] text-stone-500">Menus</p>
                  </div>
                  <div>
                    <p className="font-extrabold text-brand-600 tabular-nums">
                      {r.scan_count}
                    </p>
                    <p className="text-[10px] text-stone-500">QR Scans</p>
                  </div>
                  <div>
                    <p className="font-extrabold text-stone-900">
                      {new Date(r.updated_at).toLocaleDateString()}
                    </p>
                    <p className="text-[10px] text-stone-500">Updated</p>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2">
                <Link
                  href={restaurantUrl(r.id)}
                  onClick={() => setSelectedRestaurantId(r.id)}
                  className="inline-flex flex-1 items-center justify-center rounded-xl bg-stone-900 px-3 py-2 text-xs font-bold text-white hover:bg-stone-800"
                >
                  Open / Manage
                </Link>
                <Link
                  href="/dashboard/restaurant-profile"
                  onClick={() => setSelectedRestaurantId(r.id)}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                >
                  <Settings className="h-3.5 w-3.5" /> Edit
                </Link>
                {r.status === "approved" && r.published_menu_count > 0 && (
                  <Link
                    href={`/m/${r.slug}`}
                    target="_blank"
                    className="inline-flex items-center justify-center rounded-xl border border-stone-200 p-2 text-stone-600 hover:bg-stone-50"
                    title="Open live public menu"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-sm">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="border-b border-stone-200 bg-stone-50 text-[11px] font-bold uppercase tracking-wider text-stone-500">
              <tr>
                <th className="px-4 py-3">Restaurant</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Menus</th>
                <th className="px-4 py-3">QR Scans</th>
                <th className="px-4 py-3">Updated</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-stone-50/70">
                  <td className="px-4 py-3">
                    <p className="font-bold text-stone-900">{r.name}</p>
                    <p className="truncate max-w-xs text-[11px] text-stone-500">
                      {r.address}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="px-4 py-3 tabular-nums font-semibold">
                    {r.published_menu_count}/{r.menu_count} live
                  </td>
                  <td className="px-4 py-3 tabular-nums font-semibold text-brand-700">
                    {r.scan_count}
                  </td>
                  <td className="px-4 py-3 text-stone-500">
                    {new Date(r.updated_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <Link
                        href={restaurantUrl(r.id)}
                        onClick={() => setSelectedRestaurantId(r.id)}
                        className="rounded-lg bg-stone-900 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-stone-800"
                      >
                        Manage
                      </Link>
                      <Link
                        href="/dashboard/restaurant-profile"
                        onClick={() => setSelectedRestaurantId(r.id)}
                        className="rounded-lg border border-stone-200 px-2.5 py-1.5 text-[11px] font-semibold text-stone-700 hover:bg-stone-100"
                      >
                        Edit
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </OwnerShell>
  );
}
