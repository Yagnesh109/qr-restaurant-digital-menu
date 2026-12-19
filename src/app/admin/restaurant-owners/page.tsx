"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  CheckCircle2,
  Clock,
  Lock,
  Store,
  ExternalLink,
  Mail,
  Phone,
  Calendar,
  Activity,
} from "lucide-react";
import {
  AdminStatusBadge,
  DataTable,
  DetailDrawer,
  EmptyState,
  FilterBar,
  KpiCard,
  LoadingSkeleton,
  SearchInput,
  type DataTableColumn,
} from "@/components/admin/AdminUI";

interface OwnerRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  verified: boolean;
  locked: boolean;
  account_status: "verified" | "unverified" | "locked";
  restaurant_count: number;
  created_at: string;
  last_activity: string;
}

interface OwnerDetail {
  owner: {
    id: string;
    name: string;
    email: string;
    phone: string;
    verified: number | boolean;
    lockout_until: string | null;
    created_at: string;
  };
  restaurants: Array<{
    id: string;
    name: string;
    slug: string;
    status: string;
    currency: string;
    menu_count: number;
    scan_count: number;
    created_at: string;
  }>;
  history: Array<{
    id: string;
    restaurant_name: string;
    from_status: string | null;
    to_status: string;
    reason: string | null;
    created_at: string;
  }>;
}

function getInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || "")
      .join("") || "O"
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

const AVATAR_TONES = [
  "bg-blue-100 text-blue-700",
  "bg-emerald-100 text-emerald-700",
  "bg-violet-100 text-violet-700",
  "bg-orange-100 text-orange-700",
  "bg-cyan-100 text-cyan-700",
];

export default function RestaurantOwnersPage() {
  const [owners, setOwners] = useState<OwnerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQ, setSearchQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "verified" | "unverified" | "locked">("all");

  const [selectedOwner, setSelectedOwner] = useState<OwnerRow | null>(null);
  const [detail, setDetail] = useState<OwnerDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadOwners = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQ.trim()) params.set("q", searchQ.trim());
      if (statusFilter !== "all") params.set("status", statusFilter);
      const res = await fetch(`/api/admin/owners?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setOwners(data.owners || []);
      }
    } finally {
      setLoading(false);
    }
  }, [searchQ, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(loadOwners, 200);
    return () => clearTimeout(timer);
  }, [loadOwners]);

  const openDetail = async (owner: OwnerRow) => {
    setSelectedOwner(owner);
    setDetail(null);
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/admin/owners/${owner.id}`);
      if (res.ok) {
        const data = await res.json();
        setDetail(data);
      }
    } finally {
      setDetailLoading(false);
    }
  };

  const totalCount = owners.length;
  const verifiedCount = owners.filter((o) => o.account_status === "verified").length;
  const unverifiedCount = owners.filter((o) => o.account_status === "unverified").length;
  const lockedCount = owners.filter((o) => o.account_status === "locked").length;

  const columns: DataTableColumn<OwnerRow>[] = [
    {
      key: "owner",
      header: "Owner",
      render: (row) => {
        const colorIdx = row.name.charCodeAt(0) % AVATAR_TONES.length;
        return (
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${AVATAR_TONES[colorIdx]}`}
            >
              {getInitials(row.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate font-semibold text-slate-900">{row.name}</p>
              <p className="truncate text-xs text-slate-500">{row.email}</p>
            </div>
          </div>
        );
      },
    },
    {
      key: "restaurants",
      header: "Restaurants",
      align: "center",
      render: (row) => (
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
          <Store className="h-3.5 w-3.5 text-slate-500" />
          {row.restaurant_count}
        </span>
      ),
    },
    {
      key: "status",
      header: "Account Status",
      render: (row) => (
        <AdminStatusBadge
          status={
            row.account_status === "verified"
              ? "active"
              : row.account_status === "locked"
                ? "suspended"
                : "pending"
          }
          label={
            row.account_status === "verified"
              ? "Verified"
              : row.account_status === "locked"
                ? "Locked"
                : "Unverified"
          }
        />
      ),
    },
    {
      key: "joined",
      header: "Joined",
      render: (row) => (
        <span className="text-xs text-slate-600">{formatDate(row.created_at)}</span>
      ),
    },
    {
      key: "activity",
      header: "Last Activity",
      render: (row) => (
        <span className="text-xs text-slate-600">{formatDate(row.last_activity)}</span>
      ),
    },
    {
      key: "action",
      header: "Details",
      align: "right",
      render: (row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            openDetail(row);
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          View
        </button>
      ),
    },
  ];

  const filterChips: Array<{ key: typeof statusFilter; label: string }> = [
    { key: "all", label: "All" },
    { key: "verified", label: "Verified" },
    { key: "unverified", label: "Unverified" },
    { key: "locked", label: "Locked" },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Restaurant Owners
          </h2>
          <p className="text-xs text-slate-500">
            Browse owner accounts, linked restaurants, and status history.
          </p>
        </div>

        <Link
          href="/admin?tab=restaurants"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          <Store className="h-3.5 w-3.5 text-slate-500" />
          Back to Restaurants
        </Link>
      </div>

      {/* KPI Summary Row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Showing Owners"
          value={totalCount}
          tone="primary"
          icon={<Users className="h-5 w-5" />}
        />
        <KpiCard
          label="Verified"
          value={verifiedCount}
          tone="success"
          icon={<CheckCircle2 className="h-5 w-5" />}
        />
        <KpiCard
          label="Unverified"
          value={unverifiedCount}
          tone="warning"
          icon={<Clock className="h-5 w-5" />}
        />
        <KpiCard
          label="Locked"
          value={lockedCount}
          tone={lockedCount > 0 ? "danger" : "default"}
          icon={<Lock className="h-5 w-5" />}
        />
      </div>

      {/* Filter Bar */}
      <FilterBar>
        <SearchInput
          id="owner-search"
          label="Search restaurant owners"
          value={searchQ}
          onChange={setSearchQ}
          placeholder="Search by name, email, or phone..."
          className="w-full sm:w-80"
        />

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by account status">
          {filterChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => setStatusFilter(chip.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                statusFilter === chip.key
                  ? "bg-[#0B1228] text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </FilterBar>

      {/* Owners Table */}
      <DataTable
        columns={columns}
        data={owners}
        rowKey={(row) => row.id}
        loading={loading}
        onRowClick={openDetail}
        emptyState={
          <EmptyState
            icon={<Users className="h-6 w-6" />}
            title="No restaurant owners found"
            description="Try clearing your search or selecting a different account status filter."
          />
        }
      />

      {/* Right-Side Detail Drawer */}
      <DetailDrawer
        open={Boolean(selectedOwner)}
        title={selectedOwner?.name || "Owner Details"}
        subtitle={selectedOwner?.email}
        onClose={() => setSelectedOwner(null)}
        footer={
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={() => setSelectedOwner(null)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Close
            </button>
          </div>
        }
      >
        {detailLoading ? (
          <LoadingSkeleton rows={4} />
        ) : !detail ? (
          <EmptyState title="Unable to load owner details" />
        ) : (
          <div className="space-y-6">
            {/* Account Summary */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Account Profile
                </p>
                {selectedOwner && (
                  <AdminStatusBadge
                    status={
                      selectedOwner.account_status === "verified"
                        ? "active"
                        : selectedOwner.account_status === "locked"
                          ? "suspended"
                          : "pending"
                    }
                    label={selectedOwner.account_status}
                  />
                )}
              </div>
              <dl className="space-y-2 text-xs text-slate-700">
                <div className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 text-slate-400" />
                  <span>{detail.owner.email}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  <span>{detail.owner.phone || "No phone provided"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  <span>Joined {formatDate(detail.owner.created_at)}</span>
                </div>
              </dl>
            </div>

            {/* Linked Restaurants (read-only link to restaurant record) */}
            <div>
              <h4 className="mb-2.5 flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
                <span>Linked Restaurants ({detail.restaurants.length})</span>
              </h4>
              {detail.restaurants.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
                  No restaurants linked to this owner yet.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {detail.restaurants.map((r) => (
                    <li
                      key={r.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {r.name}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          /{r.slug} • {r.menu_count} menus • {r.scan_count} scans
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <AdminStatusBadge status={r.status} />
                        <Link
                          href="/admin?tab=restaurants"
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                        >
                          Open <ExternalLink className="h-3 w-3" />
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Account / Restaurant Status History */}
            <div>
              <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <Activity className="h-3.5 w-3.5" />
                Account History
              </h4>
              {detail.history.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
                  No status changes recorded yet.
                </p>
              ) : (
                <ol className="space-y-3 border-l border-slate-200 pl-4">
                  {detail.history.map((h) => (
                    <li key={h.id} className="relative">
                      <span
                        aria-hidden="true"
                        className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-[#2563EB] ring-4 ring-white"
                      />
                      <p className="text-xs font-semibold text-slate-900">
                        {h.restaurant_name} →{" "}
                        <span className="capitalize">{h.to_status.replace(/_/g, " ")}</span>
                      </p>
                      {h.reason && (
                        <p className="mt-0.5 text-xs text-slate-600">{h.reason}</p>
                      )}
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {formatDate(h.created_at)}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        )}
      </DetailDrawer>
    </div>
  );
}
