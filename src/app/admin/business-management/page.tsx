"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Store,
  Clock,
  Users,
  CheckCircle2,
  Ban,
  EyeOff,
  RotateCcw,
  MessageSquareWarning,
  XCircle,
  MapPin,
  Mail,
  Phone,
  Calendar,
  ExternalLink,
  Activity,
  Lock,
} from "lucide-react";
import {
  AdminStatusBadge,
  ConfirmDialog,
  DataTable,
  DetailDrawer,
  EmptyState,
  FilterBar,
  KpiCard,
  LoadingSkeleton,
  SearchInput,
  useToast,
  type DataTableColumn,
} from "@/components/admin/AdminUI";

type BusinessTab = "restaurants" | "pending" | "owners";

interface RestaurantRow {
  id: string;
  name: string;
  slug: string;
  short_code: string;
  address: string;
  contact_phone: string;
  contact_email: string;
  currency: string;
  status: string;
  subscription_active?: number | boolean;
  review_notes: string | null;
  owner_name: string;
  owner_email: string;
  owner_phone: string;
  menu_count: number;
  scan_count: number;
  created_at: string;
}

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
    created_at: string;
  };
  restaurants: Array<{
    id: string;
    name: string;
    slug: string;
    status: string;
    menu_count: number;
    scan_count: number;
  }>;
  history: Array<{
    id: string;
    restaurant_name: string;
    to_status: string;
    reason: string | null;
    created_at: string;
  }>;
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

export default function BusinessManagementPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const toast = useToast();

  const initialTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<BusinessTab>(
    initialTab === "pending" || initialTab === "owners" ? initialTab : "restaurants"
  );

  const [restaurants, setRestaurants] = useState<RestaurantRow[]>([]);
  const [owners, setOwners] = useState<OwnerRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQ, setSearchQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Restaurant detail drawer & decision modal
  const [selectedRestaurant, setSelectedRestaurant] = useState<RestaurantRow | null>(null);
  const [decisionModal, setDecisionModal] = useState<{
    restaurant: RestaurantRow;
    decision: "approve" | "reject" | "request_changes" | "suspend" | "reinstate";
  } | null>(null);
  const [decisionReason, setDecisionReason] = useState("");
  const [submittingDecision, setSubmittingDecision] = useState(false);

  // Owner detail drawer
  const [selectedOwner, setSelectedOwner] = useState<OwnerRow | null>(null);
  const [ownerDetail, setOwnerDetail] = useState<OwnerDetail | null>(null);
  const [ownerDetailLoading, setOwnerDetailLoading] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [rRes, oRes] = await Promise.all([
        fetch("/api/admin/restaurants?status=all"),
        fetch("/api/admin/owners"),
      ]);
      if (rRes.ok) {
        const rData = await rRes.json();
        setRestaurants(rData.restaurants || []);
      }
      if (oRes.ok) {
        const oData = await oRes.json();
        setOwners(oData.owners || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const switchTab = (tab: BusinessTab) => {
    setActiveTab(tab);
    setSearchQ("");
    setStatusFilter("all");
    router.replace(`/admin/business-management?tab=${tab}`, { scroll: false });
  };

  const openOwnerDetail = async (owner: OwnerRow) => {
    setSelectedOwner(owner);
    setOwnerDetail(null);
    setOwnerDetailLoading(true);
    try {
      const res = await fetch(`/api/admin/owners/${owner.id}`);
      if (res.ok) {
        setOwnerDetail(await res.json());
      }
    } finally {
      setOwnerDetailLoading(false);
    }
  };

  const openDecision = (
    restaurant: RestaurantRow,
    decision: "approve" | "reject" | "request_changes" | "suspend" | "reinstate"
  ) => {
    setDecisionReason("");
    setDecisionModal({ restaurant, decision });
  };

  const submitDecision = async () => {
    if (!decisionModal) return;
    const { restaurant, decision } = decisionModal;
    const needsReason =
      decision === "reject" || decision === "request_changes" || decision === "suspend";

    if (needsReason && decisionReason.trim().length < 3) {
      toast.warning("Reason required", "Please enter a clear reason (at least 3 characters).");
      return;
    }

    setSubmittingDecision(true);
    try {
      const res = await fetch(`/api/admin/restaurants/${restaurant.id}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, reason: decisionReason.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error("Action failed", data.error || "Unable to update restaurant status.");
        return;
      }
      toast.success(
        "Status updated",
        `${restaurant.name} has been updated (${decision.replace("_", " ")}).`
      );
      setDecisionModal(null);
      setSelectedRestaurant(null);
      await loadAll();
    } finally {
      setSubmittingDecision(false);
    }
  };

  // Counts
  const totalRestaurants = restaurants.length;
  const activeRestaurants = restaurants.filter((r) => r.status === "approved").length;
  const suspendedRestaurants = restaurants.filter((r) => r.status === "suspended").length;
  const unpublishedRestaurants = restaurants.filter((r) => r.menu_count === 0 || r.status !== "approved").length;
  const pendingApplications = restaurants.filter(
    (r) => r.status === "pending" || r.status === "changes_required"
  );

  const totalOwners = owners.length;
  const activeOwners = owners.filter((o) => o.account_status === "verified").length;
  const blockedOwners = owners.filter((o) => o.account_status === "locked").length;

  // Filtered lists
  const filteredRestaurants = restaurants.filter((r) => {
    const q = searchQ.trim().toLowerCase();
    const matchesQ =
      !q ||
      r.name.toLowerCase().includes(q) ||
      r.owner_name.toLowerCase().includes(q) ||
      r.owner_email.toLowerCase().includes(q) ||
      r.slug.toLowerCase().includes(q);
    const matchesStatus = statusFilter === "all" || r.status === statusFilter;
    return matchesQ && matchesStatus;
  });

  const filteredOwners = owners.filter((o) => {
    const q = searchQ.trim().toLowerCase();
    const matchesQ =
      !q ||
      o.name.toLowerCase().includes(q) ||
      o.email.toLowerCase().includes(q) ||
      o.phone.toLowerCase().includes(q);
    const matchesStatus = statusFilter === "all" || o.account_status === statusFilter;
    return matchesQ && matchesStatus;
  });

  // Table Columns: Tab 1 (Restaurants)
  const restaurantColumns: DataTableColumn<RestaurantRow>[] = [
    {
      key: "name",
      header: "Restaurant Name",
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
      render: (row) => <span className="font-medium text-slate-800">{row.owner_name}</span>,
    },
    {
      key: "email",
      header: "Email",
      render: (row) => <span className="text-xs text-slate-600">{row.owner_email}</span>,
    },
    {
      key: "date",
      header: "Registration Date",
      render: (row) => <span className="text-xs text-slate-600">{formatDate(row.created_at)}</span>,
    },
    {
      key: "status",
      header: "Approval Status",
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
      key: "menus",
      header: "Menus",
      align: "center",
      render: (row) => <span className="font-semibold text-slate-800">{row.menu_count}</span>,
    },
    {
      key: "scans",
      header: "QR Scans",
      align: "center",
      render: (row) => <span className="font-semibold text-slate-800">{row.scan_count}</span>,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setSelectedRestaurant(row)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            View
          </button>
          {row.status === "pending" && (
            <button
              type="button"
              onClick={() => setSelectedRestaurant(row)}
              className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
            >
              Review
            </button>
          )}
          {row.status === "approved" && (
            <button
              type="button"
              onClick={() => openDecision(row, "suspend")}
              className="rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              Suspend
            </button>
          )}
          {row.status === "suspended" && (
            <button
              type="button"
              onClick={() => openDecision(row, "reinstate")}
              className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
            >
              Reinstate
            </button>
          )}
        </div>
      ),
    },
  ];

  // Table Columns: Tab 3 (Restaurant Owners)
  const ownerColumns: DataTableColumn<OwnerRow>[] = [
    {
      key: "owner",
      header: "Owner Name",
      render: (row) => (
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700">
            {getInitials(row.name)}
          </span>
          <span className="font-semibold text-slate-900">{row.name}</span>
        </div>
      ),
    },
    {
      key: "email",
      header: "Email",
      render: (row) => <span className="text-xs text-slate-600">{row.email}</span>,
    },
    {
      key: "restaurants",
      header: "Restaurants",
      align: "center",
      render: (row) => (
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
          {row.restaurant_count}
        </span>
      ),
    },
    {
      key: "joined",
      header: "Registration Date",
      render: (row) => <span className="text-xs text-slate-600">{formatDate(row.created_at)}</span>,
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
              ? "Active"
              : row.account_status === "locked"
                ? "Blocked"
                : "Unverified"
          }
        />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            openOwnerDetail(row);
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
        >
          View Profile
        </button>
      ),
    },
  ];

  const tabItems: Array<{
    key: BusinessTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count: number;
  }> = [
    { key: "restaurants", label: "Restaurants", icon: Store, count: totalRestaurants },
    { key: "pending", label: "Pending Approvals", icon: Clock, count: pendingApplications.length },
    { key: "owners", label: "Restaurant Owners", icon: Users, count: totalOwners },
  ];

  return (
    <div className="space-y-5">
      {/* Page Title */}
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Business Management
        </h2>
        <p className="text-xs text-slate-500">
          Manage all restaurants, review pending applications, and oversee owner accounts.
        </p>
      </div>

      {/* Horizontal Segmented Secondary Navigation Bar (ALL THREE VISIBLE) */}
      <div
        role="tablist"
        aria-label="Business management sections"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm"
      >
        {tabItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => switchTab(item.key)}
              className={`flex flex-1 min-w-[160px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                isActive
                  ? "bg-gradient-to-r from-[#06B6D4] via-[#2563EB] to-[#6366F1] text-white shadow-md shadow-blue-600/20"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
              <span
                className={`inline-flex min-w-[22px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                  isActive
                    ? "bg-white/25 text-white"
                    : item.key === "pending" && item.count > 0
                      ? "bg-orange-100 text-orange-700"
                      : "bg-slate-200/80 text-slate-700"
                }`}
              >
                {item.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* ========================== TAB 1: RESTAURANTS ========================== */}
      {activeTab === "restaurants" && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Total Restaurants"
              value={totalRestaurants}
              tone="primary"
              icon={<Store className="h-5 w-5" />}
            />
            <KpiCard
              label="Active Restaurants"
              value={activeRestaurants}
              tone="success"
              icon={<CheckCircle2 className="h-5 w-5" />}
            />
            <KpiCard
              label="Suspended Restaurants"
              value={suspendedRestaurants}
              tone="danger"
              icon={<Ban className="h-5 w-5" />}
            />
            <KpiCard
              label="Unpublished Restaurants"
              value={unpublishedRestaurants}
              tone="warning"
              icon={<EyeOff className="h-5 w-5" />}
            />
          </div>

          <FilterBar>
            <SearchInput
              id="bm-restaurant-search"
              label="Search restaurants"
              value={searchQ}
              onChange={setSearchQ}
              placeholder="Search restaurant, owner, email, or slug..."
              className="w-full sm:w-80"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              {["all", "approved", "pending", "changes_required", "suspended", "rejected"].map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                      statusFilter === st
                        ? "bg-[#0B1228] text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {st.replace(/_/g, " ")}
                  </button>
                )
              )}
            </div>
          </FilterBar>

          <DataTable
            columns={restaurantColumns}
            data={filteredRestaurants}
            rowKey={(r) => r.id}
            loading={loading}
            onRowClick={(r) => setSelectedRestaurant(r)}
            emptyState={
              <EmptyState
                icon={<Store className="h-6 w-6" />}
                title="No restaurants match your filters"
              />
            }
          />
        </div>
      )}

      {/* ====================== TAB 2: PENDING APPROVALS ====================== */}
      {activeTab === "pending" && (
        <div className="space-y-4">
          {loading ? (
            <LoadingSkeleton rows={4} />
          ) : pendingApplications.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
              <EmptyState
                icon={<CheckCircle2 className="h-8 w-8 text-emerald-500" />}
                title="All caught up!"
                description="There are no pending restaurant applications waiting for review."
              />
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {pendingApplications.map((app) => (
                <div
                  key={app.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-bold text-slate-900">
                          {app.name}
                        </h3>
                        <p className="text-xs text-slate-500">
                          Category: Restaurant • Currency: {app.currency} • /{app.slug}
                        </p>
                      </div>
                      <AdminStatusBadge status={app.status} />
                    </div>

                    <dl className="grid gap-2 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-700 sm:grid-cols-2">
                      <div className="flex items-center gap-2">
                        <Users className="h-3.5 w-3.5 text-slate-400" />
                        <span className="truncate font-medium">{app.owner_name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Mail className="h-3.5 w-3.5 text-slate-400" />
                        <span className="truncate">{app.owner_email}</span>
                      </div>
                      <div className="flex items-center gap-2 sm:col-span-2">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{app.address || "No address provided"}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        <span>Submitted {formatDate(app.created_at)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        <span>{app.contact_phone || app.owner_phone || "—"}</span>
                      </div>
                    </dl>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                    <button
                      type="button"
                      onClick={() => setSelectedRestaurant(app)}
                      className="text-xs font-semibold text-[#2563EB] hover:underline"
                    >
                      Review full application →
                    </button>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openDecision(app, "approve")}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => openDecision(app, "request_changes")}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600"
                      >
                        <MessageSquareWarning className="h-3.5 w-3.5" /> Request Changes
                      </button>
                      <button
                        type="button"
                        onClick={() => openDecision(app, "reject")}
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ====================== TAB 3: RESTAURANT OWNERS ====================== */}
      {activeTab === "owners" && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <KpiCard
              label="Total Owners"
              value={totalOwners}
              tone="primary"
              icon={<Users className="h-5 w-5" />}
            />
            <KpiCard
              label="Active Owners"
              value={activeOwners}
              tone="success"
              icon={<CheckCircle2 className="h-5 w-5" />}
            />
            <KpiCard
              label="Blocked Owners"
              value={blockedOwners}
              tone={blockedOwners > 0 ? "danger" : "default"}
              icon={<Lock className="h-5 w-5" />}
            />
          </div>

          <FilterBar>
            <SearchInput
              id="bm-owner-search"
              label="Search owners"
              value={searchQ}
              onChange={setSearchQ}
              placeholder="Search owner name, email, or phone..."
              className="w-full sm:w-80"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { key: "all", label: "All" },
                { key: "verified", label: "Active" },
                { key: "unverified", label: "Unverified" },
                { key: "locked", label: "Blocked" },
              ].map((st) => (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => setStatusFilter(st.key)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    statusFilter === st.key
                      ? "bg-[#0B1228] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </FilterBar>

          <DataTable
            columns={ownerColumns}
            data={filteredOwners}
            rowKey={(o) => o.id}
            loading={loading}
            onRowClick={openOwnerDetail}
            emptyState={
              <EmptyState
                icon={<Users className="h-6 w-6" />}
                title="No restaurant owners found"
              />
            }
          />
        </div>
      )}

      {/* Restaurant Detail / Review Drawer */}
      <DetailDrawer
        open={Boolean(selectedRestaurant)}
        title={selectedRestaurant?.name || "Restaurant Details"}
        subtitle={selectedRestaurant ? `/${selectedRestaurant.slug} • Owner: ${selectedRestaurant.owner_name}` : undefined}
        onClose={() => setSelectedRestaurant(null)}
        footer={
          selectedRestaurant && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {selectedRestaurant.status !== "approved" && (
                <button
                  type="button"
                  onClick={() => openDecision(selectedRestaurant, "approve")}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                </button>
              )}
              {selectedRestaurant.status === "pending" && (
                <button
                  type="button"
                  onClick={() => openDecision(selectedRestaurant, "request_changes")}
                  className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-600"
                >
                  <MessageSquareWarning className="h-3.5 w-3.5" /> Request Changes
                </button>
              )}
              {selectedRestaurant.status === "approved" && (
                <button
                  type="button"
                  onClick={() => openDecision(selectedRestaurant, "suspend")}
                  className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  <Ban className="h-3.5 w-3.5" /> Suspend
                </button>
              )}
              {selectedRestaurant.status === "suspended" && (
                <button
                  type="button"
                  onClick={() => openDecision(selectedRestaurant, "reinstate")}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reinstate
                </button>
              )}
            </div>
          )
        }
      >
        {selectedRestaurant && (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <AdminStatusBadge status={selectedRestaurant.status} />
              <AdminStatusBadge
                status={
                  selectedRestaurant.subscription_active !== 0 &&
                  selectedRestaurant.subscription_active !== false
                    ? "active"
                    : "inactive"
                }
                label={
                  selectedRestaurant.subscription_active !== 0 &&
                  selectedRestaurant.subscription_active !== false
                    ? "Subscription Active"
                    : "Subscription Inactive"
                }
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2 text-xs text-slate-700">
              <p className="font-semibold uppercase tracking-wide text-slate-500">
                Submitted Information
              </p>
              <p><strong>Address:</strong> {selectedRestaurant.address || "—"}</p>
              <p><strong>Contact Email:</strong> {selectedRestaurant.contact_email || selectedRestaurant.owner_email}</p>
              <p><strong>Contact Phone:</strong> {selectedRestaurant.contact_phone || selectedRestaurant.owner_phone}</p>
              <p><strong>Currency:</strong> {selectedRestaurant.currency}</p>
              <p><strong>Registered:</strong> {formatDate(selectedRestaurant.created_at)}</p>
              <p><strong>Menus:</strong> {selectedRestaurant.menu_count} • <strong>QR Scans:</strong> {selectedRestaurant.scan_count}</p>
              {selectedRestaurant.review_notes && (
                <p className="pt-1 text-amber-800">
                  <strong>Latest Review Notes:</strong> {selectedRestaurant.review_notes}
                </p>
              )}
            </div>
          </div>
        )}
      </DetailDrawer>

      {/* Owner Profile Detail Drawer */}
      <DetailDrawer
        open={Boolean(selectedOwner)}
        title={selectedOwner?.name || "Owner Profile"}
        subtitle={selectedOwner?.email}
        onClose={() => setSelectedOwner(null)}
      >
        {ownerDetailLoading ? (
          <LoadingSkeleton rows={4} />
        ) : !ownerDetail ? (
          <EmptyState title="Unable to load owner details" />
        ) : (
          <div className="space-y-5">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-700 space-y-1.5">
              <p className="font-semibold uppercase tracking-wide text-slate-500">Account Details</p>
              <p><strong>Email:</strong> {ownerDetail.owner.email}</p>
              <p><strong>Phone:</strong> {ownerDetail.owner.phone || "—"}</p>
              <p><strong>Joined:</strong> {formatDate(ownerDetail.owner.created_at)}</p>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Linked Restaurants ({ownerDetail.restaurants.length})
              </h4>
              <ul className="space-y-2">
                {ownerDetail.restaurants.map((r) => (
                  <li
                    key={r.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{r.name}</p>
                      <p className="truncate text-xs text-slate-500">
                        /{r.slug} • {r.menu_count} menus • {r.scan_count} scans
                      </p>
                    </div>
                    <AdminStatusBadge status={r.status} />
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <Activity className="h-3.5 w-3.5" /> Status History
              </h4>
              {ownerDetail.history.length === 0 ? (
                <p className="text-xs text-slate-500">No history recorded yet.</p>
              ) : (
                <ol className="space-y-2.5 border-l border-slate-200 pl-3.5">
                  {ownerDetail.history.map((h) => (
                    <li key={h.id} className="relative text-xs">
                      <span className="absolute -left-[19px] top-1.5 h-2 w-2 rounded-full bg-[#2563EB] ring-4 ring-white" />
                      <p className="font-semibold text-slate-900">
                        {h.restaurant_name} → <span className="capitalize">{h.to_status.replace(/_/g, " ")}</span>
                      </p>
                      {h.reason && <p className="text-slate-600">{h.reason}</p>}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        )}
      </DetailDrawer>

      {/* Decision Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(decisionModal)}
        title={
          decisionModal
            ? `${decisionModal.decision.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase())} Restaurant`
            : "Confirm Action"
        }
        description={
          decisionModal
            ? `Are you sure you want to ${decisionModal.decision.replace(/_/g, " ")} "${decisionModal.restaurant.name}"?`
            : ""
        }
        confirmLabel={
          decisionModal
            ? decisionModal.decision.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase())
            : "Confirm"
        }
        variant={
          decisionModal &&
          (decisionModal.decision === "reject" || decisionModal.decision === "suspend")
            ? "danger"
            : "primary"
        }
        loading={submittingDecision}
        onConfirm={submitDecision}
        onCancel={() => setDecisionModal(null)}
      >
        <div className="space-y-1.5">
          <label
            htmlFor="decision-reason"
            className="text-xs font-semibold text-slate-700"
          >
            Reason{" "}
            {decisionModal &&
            (decisionModal.decision === "reject" ||
              decisionModal.decision === "request_changes" ||
              decisionModal.decision === "suspend")
              ? "(required)"
              : "(optional)"}
          </label>
          <textarea
            id="decision-reason"
            rows={3}
            value={decisionReason}
            onChange={(e) => setDecisionReason(e.target.value)}
            placeholder="Provide a clear reason for the owner..."
            className="w-full rounded-xl border border-slate-200 p-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
      </ConfirmDialog>
    </div>
  );
}
