"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  XCircle,
  MessageSquareWarning,
  Ban,
  RotateCcw,
  Search,
  ShieldCheck,
  FileText,
  Flag,
  Palette,
  BarChart3,
  ExternalLink,
  GripVertical,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { DashboardHeader } from "@/components/DashboardHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { AdminDashboardView } from "@/components/admin/AdminDashboardView";

interface AdminStats {
  pendingCount: number;
  activeCount: number;
  suspendedCount: number;
  changesRequiredCount: number;
  publishedMenusCount: number;
  totalMenusCount: number;
  totalQrCodes: number;
  totalScans: number;
  openAbuseReports: number;
}

interface AdminRestaurantRow {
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

interface AuditLogRow {
  id: string;
  actor_email: string | null;
  action: string;
  target_type: string;
  target_id: string;
  reason: string | null;
  created_at: string;
}

interface AbuseReportRow {
  id: string;
  restaurant_id: string;
  restaurant_name: string;
  restaurant_slug: string;
  restaurant_status: string;
  reason: string;
  details: string | null;
  status: string;
  resolution_notes: string | null;
  created_at: string;
}

interface TemplateRow {
  id: string;
  name: string;
  category_tag: string;
  description: string;
  is_active: number;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlTab = searchParams.get("tab");
  const [adminEmail, setAdminEmail] = useState("");
  const [tab, setTab] = useState<
    "overview" | "restaurants" | "templates" | "abuse" | "audit" | "analytics"
  >(() => {
    if (
      urlTab === "restaurants" ||
      urlTab === "templates" ||
      urlTab === "abuse" ||
      urlTab === "audit" ||
      urlTab === "analytics"
    ) {
      return urlTab;
    }
    return "overview";
  });

  useEffect(() => {
    if (
      urlTab === "restaurants" ||
      urlTab === "templates" ||
      urlTab === "abuse" ||
      urlTab === "audit" ||
      urlTab === "analytics"
    ) {
      setTab(urlTab);
    } else {
      setTab("overview");
    }
  }, [urlTab]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [restaurants, setRestaurants] = useState<AdminRestaurantRow[]>([]);
  const [topScans, setTopScans] = useState<
    Array<{ id: string; name: string; slug: string; status: string; scan_count: number }>
  >([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [reports, setReports] = useState<AbuseReportRow[]>([]);
  const [templates, setTemplates] = useState<TemplateRow[]>([]);

  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQ, setSearchQ] = useState("");
  const [selectedRestaurant, setSelectedRestaurant] =
    useState<AdminRestaurantRow | null>(null);
  const [subscriptionTarget, setSubscriptionTarget] = useState<{
    restaurant: AdminRestaurantRow;
    nextActive: boolean;
  } | null>(null);
  const [togglingSubscription, setTogglingSubscription] = useState(false);
  const [deleteTemplateTarget, setDeleteTemplateTarget] =
    useState<TemplateRow | null>(null);
  const [deletingTemplate, setDeletingTemplate] = useState(false);
  const [selectedHistory, setSelectedHistory] = useState<
    Array<{ id: string; to_status: string; reason: string | null; created_at: string }>
  >([]);
  const [decisionReason, setDecisionReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Create template form & studio state
  const [tplName, setTplName] = useState("");
  const [tplTag, setTplTag] = useState("");
  const [tplDesc, setTplDesc] = useState("");
  const [tplColor, setTplColor] = useState("#ea580c");
  const [tplMode, setTplMode] = useState<"light" | "dark">("light");
  const [tplLayout, setTplLayout] = useState<"classic" | "cards" | "compact">("cards");
  const [tplFont, setTplFont] = useState<"sans" | "serif" | "display">("sans");
  const [isDropActive, setIsDropActive] = useState(false);

  const TEMPLATE_PRESETS = [
    {
      name: "Coastal Seafood",
      tag: "Seafood",
      desc: "Breezy ocean palette with crisp photo cards for fresh catches and raw bars.",
      color: "#0284c7",
      mode: "light" as const,
      layout: "cards" as const,
      font: "sans" as const,
    },
    {
      name: "Artisan Bakery",
      tag: "Bakery & Cafe",
      desc: "Warm golden tones with classic editorial typography for pastries and coffee.",
      color: "#d97706",
      mode: "light" as const,
      layout: "classic" as const,
      font: "serif" as const,
    },
    {
      name: "Midnight Lounge",
      tag: "Bar & Grill",
      desc: "Sleek dark mode showcase with bold display headings for cocktails and tapas.",
      color: "#a855f7",
      mode: "dark" as const,
      layout: "cards" as const,
      font: "display" as const,
    },
    {
      name: "Garden Bistro",
      tag: "Organic & Vegan",
      desc: "Fresh emerald accents and airy card layout for farm-to-table dining.",
      color: "#059669",
      mode: "light" as const,
      layout: "cards" as const,
      font: "serif" as const,
    },
    {
      name: "Street Taco",
      tag: "Fast Casual",
      desc: "Vibrant crimson energy with compact scannable rows for quick counter ordering.",
      color: "#e11d48",
      mode: "light" as const,
      layout: "compact" as const,
      font: "display" as const,
    },
    {
      name: "Spice Heritage",
      tag: "Fine Dining",
      desc: "Rich amber-on-charcoal elegance tailored for signature tasting menus.",
      color: "#f59e0b",
      mode: "dark" as const,
      layout: "classic" as const,
      font: "serif" as const,
    },
  ];

  const COLOR_SWATCHES = [
    { label: "Sunset", hex: "#ea580c" },
    { label: "Ocean", hex: "#0284c7" },
    { label: "Emerald", hex: "#059669" },
    { label: "Crimson", hex: "#e11d48" },
    { label: "Violet", hex: "#9333ea" },
    { label: "Saffron", hex: "#d97706" },
    { label: "Teal", hex: "#0d9488" },
    { label: "Slate", hex: "#334155" },
  ];

  const applyStudioBlock = (payload: {
    kind: "preset" | "color" | "layout" | "font" | "mode";
    value?: string;
    preset?: (typeof TEMPLATE_PRESETS)[number];
  }) => {
    if (payload.kind === "preset" && payload.preset) {
      setTplName(payload.preset.name);
      setTplTag(payload.preset.tag);
      setTplDesc(payload.preset.desc);
      setTplColor(payload.preset.color);
      setTplMode(payload.preset.mode);
      setTplLayout(payload.preset.layout);
      setTplFont(payload.preset.font);
    } else if (payload.kind === "color" && payload.value) {
      setTplColor(payload.value);
    } else if (payload.kind === "layout" && payload.value) {
      setTplLayout(payload.value as "classic" | "cards" | "compact");
    } else if (payload.kind === "font" && payload.value) {
      setTplFont(payload.value as "sans" | "serif" | "display");
    } else if (payload.kind === "mode" && payload.value) {
      setTplMode(payload.value as "light" | "dark");
    }
  };

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadAll = useCallback(async () => {
    const meRes = await fetch("/api/auth/me?portal=admin");
    if (!meRes.ok) {
      router.push("/admin/login");
      return;
    }
    const meData = await meRes.json();
    if (meData.user.role !== "admin") {
      router.push("/dashboard");
      return;
    }
    setAdminEmail(meData.user.email);

    const [ovRes, restRes, tplRes, repRes, logRes] = await Promise.all([
      fetch("/api/admin/overview"),
      fetch(
        `/api/admin/restaurants?status=${encodeURIComponent(
          statusFilter
        )}&q=${encodeURIComponent(searchQ)}`
      ),
      fetch("/api/admin/templates"),
      fetch("/api/admin/abuse-reports"),
      fetch("/api/admin/audit-logs"),
    ]);

    if (ovRes.ok) {
      const ov = await ovRes.json();
      setStats(ov.stats);
      setTopScans(ov.topRestaurantsByScans || []);
    }
    if (restRes.ok) {
      const rd = await restRes.json();
      setRestaurants(rd.restaurants || []);
    }
    if (tplRes.ok) {
      const td = await tplRes.json();
      setTemplates(td.templates || []);
    }
    if (repRes.ok) {
      const rpd = await repRes.json();
      setReports(rpd.reports || []);
    }
    if (logRes.ok) {
      const ld = await logRes.json();
      setAuditLogs(ld.logs || []);
    }
    setLoading(false);
  }, [router, statusFilter, searchQ]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openReview = async (row: AdminRestaurantRow) => {
    setSelectedRestaurant(row);
    setDecisionReason("");
    setError(null);
    const res = await fetch(`/api/admin/restaurants/${row.id}`);
    if (res.ok) {
      const data = await res.json();
      setSelectedHistory(data.history || []);
    }
  };

  const handleDecision = async (
    decision:
      | "approve"
      | "reject"
      | "request_changes"
      | "suspend"
      | "reinstate"
  ) => {
    if (!selectedRestaurant) return;
    setError(null);
    const res = await fetch(
      `/api/admin/restaurants/${selectedRestaurant.id}/decision`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, reason: decisionReason }),
      }
    );
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Decision failed.");
      return;
    }
    notify(`Action "${decision.replace("_", " ")}" completed & logged.`);
    setSelectedRestaurant(null);
    setDecisionReason("");
    await loadAll();
  };

  const handleConfirmSubscriptionToggle = async () => {
    if (!subscriptionTarget) return;
    setTogglingSubscription(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/restaurants/${subscriptionTarget.restaurant.id}/subscription`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ active: subscriptionTarget.nextActive }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update subscription.");
        return;
      }
      notify(
        `Subscription ${
          subscriptionTarget.nextActive ? "enabled" : "disabled"
        } for "${subscriptionTarget.restaurant.name}".`
      );
      setSubscriptionTarget(null);
      await loadAll();
    } finally {
      setTogglingSubscription(false);
    }
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: tplName,
        category_tag: tplTag,
        description: tplDesc,
        default_theme_settings: {
          primaryColor: tplColor,
          secondaryColor: tplColor,
          mode: tplMode,
          layout: tplLayout,
          fontFamily: tplFont,
          backgroundColor: tplMode === "dark" ? "#1c1917" : "#fffaf5",
          textColor: tplMode === "dark" ? "#fafaf9" : "#1c1917",
        },
      }),
    });
    if (res.ok) {
      setTplName("");
      setTplTag("");
      setTplDesc("");
      notify("Template created.");
      await loadAll();
    }
  };

  const handleToggleTemplate = async (tpl: TemplateRow) => {
    await fetch("/api/admin/templates", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: tpl.id, is_active: !tpl.is_active }),
    });
    await loadAll();
  };

  const handleConfirmDeleteTemplate = async () => {
    if (!deleteTemplateTarget) return;
    setDeletingTemplate(true);
    try {
      const res = await fetch(
        `/api/admin/templates?id=${encodeURIComponent(deleteTemplateTarget.id)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        notify(`Template "${deleteTemplateTarget.name}" deleted.`);
        setDeleteTemplateTarget(null);
        await loadAll();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Failed to delete template.");
      }
    } finally {
      setDeletingTemplate(false);
    }
  };

  const handleAbuseAction = async (
    reportId: string,
    action: "resolve" | "dismiss" | "suspend_restaurant" | "unpublish_menus"
  ) => {
    await fetch("/api/admin/abuse-reports", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportId, action }),
    });
    notify("Abuse report updated.");
    await loadAll();
  };

  if (tab === "overview") {
    return (
      <AdminDashboardView
        onNavigateTab={(t) => {
          setTab(t);
          router.push(`/admin?tab=${t}`);
        }}
      />
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-500">
        Loading Admin Console...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <DashboardHeader
        title="MenuPulse Platform Admin"
        userEmail={adminEmail}
        isAdmin={true}
      />

      <main className="w-full px-4 py-8 sm:px-6 lg:px-8">
        {toast && (
          <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
            {toast}
          </div>
        )}

        {/* Overview KPIs (FR-AD-02, FR-AD-09) */}
        {stats && (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {[
              {
                label: "Pending Review",
                val: stats.pendingCount,
                accent: "text-amber-600",
              },
              {
                label: "Active Restaurants",
                val: stats.activeCount,
                accent: "text-emerald-600",
              },
              {
                label: "Suspended",
                val: stats.suspendedCount,
                accent: "text-red-600",
              },
              {
                label: "Published Menus",
                val: `${stats.publishedMenusCount}/${stats.totalMenusCount}`,
                accent: "text-stone-900",
              },
              {
                label: "Total QR Scans",
                val: stats.totalScans,
                accent: "text-brand-600",
              },
              {
                label: "Open Abuse Reports",
                val: stats.openAbuseReports,
                accent: "text-rose-600",
              },
            ].map((k) => (
              <div
                key={k.label}
                className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
              >
                <p className="text-xs font-semibold text-stone-500">
                  {k.label}
                </p>
                <p className={`mt-1.5 text-2xl font-extrabold ${k.accent}`}>
                  {k.val}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Admin Navigation Tabs */}
        <div className="mt-6 flex flex-wrap gap-2 border-b border-stone-200 pb-3">
          {(
            [
              {
                id: "restaurants",
                label: "Restaurants & Approvals",
                icon: ShieldCheck,
              },
              { id: "templates", label: "Templates", icon: Palette },
              { id: "abuse", label: "Abuse Queue", icon: Flag },
              { id: "audit", label: "Audit Log", icon: FileText },
              { id: "analytics", label: "Platform Analytics", icon: BarChart3 },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                tab === t.id
                  ? "bg-stone-900 text-white"
                  : "bg-white text-stone-700 hover:bg-stone-100"
              }`}
            >
              <t.icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          ))}
        </div>

        {/* RESTAURANTS & APPROVAL QUEUE */}
        {tab === "restaurants" && (
          <div className="mt-6">
            <div>
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-stone-200 bg-white p-4">
                <div className="flex flex-1 items-center gap-2 rounded-xl border border-stone-200 px-3 py-2">
                  <Search className="h-4 w-4 text-stone-400" />
                  <input
                    value={searchQ}
                    onChange={(e) => setSearchQ(e.target.value)}
                    placeholder="Search by restaurant name, slug, or owner email..."
                    className="w-full text-sm outline-none"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-xl border border-stone-200 px-3 py-2 text-xs font-bold"
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved / Active</option>
                  <option value="changes_required">Changes Required</option>
                  <option value="suspended">Suspended</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>

              <div className="mt-4 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-stone-200 bg-stone-50 text-stone-500">
                      <tr>
                        <th className="px-4 py-3 font-bold">Restaurant</th>
                        <th className="px-4 py-3 font-bold">Owner</th>
                        <th className="px-4 py-3 font-bold">Status</th>
                        <th className="px-4 py-3 font-bold">Subscription</th>
                        <th className="px-4 py-3 font-bold">Menus / Scans</th>
                        <th className="px-4 py-3 font-bold text-right">
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {restaurants.map((r) => {
                        const subActive =
                          r.subscription_active !== 0 &&
                          r.subscription_active !== false;
                        return (
                        <tr key={r.id} className="hover:bg-stone-50/70">
                          <td className="px-4 py-3">
                            <p className="font-bold text-stone-900">{r.name}</p>
                            <p className="font-mono text-[11px] text-stone-500">
                              /m/{r.slug}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-stone-800">
                              {r.owner_name}
                            </p>
                            <p className="text-stone-500">{r.owner_email}</p>
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={r.status} />
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={subActive}
                              aria-label={`Toggle subscription for ${r.name}`}
                              onClick={() =>
                                setSubscriptionTarget({
                                  restaurant: r,
                                  nextActive: !subActive,
                                })
                              }
                              className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 hover:bg-stone-50"
                            >
                              <span
                                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                                  subActive ? "bg-emerald-500" : "bg-stone-300"
                                }`}
                              >
                                <span
                                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                                    subActive ? "translate-x-4.5" : "translate-x-1"
                                  }`}
                                />
                              </span>
                              <span
                                className={`text-[11px] font-bold ${
                                  subActive ? "text-emerald-700" : "text-red-600"
                                }`}
                              >
                                {subActive ? "Active" : "Disabled"}
                              </span>
                            </button>
                          </td>
                          <td className="px-4 py-3 text-stone-600">
                            {r.menu_count} menus · {r.scan_count} scans
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => openReview(r)}
                              className="rounded-xl bg-stone-900 px-3 py-1.5 font-bold text-white hover:bg-stone-800"
                            >
                              Review
                            </button>
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Subscription Confirmation Modal */}
            {subscriptionTarget && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
                onClick={() => !togglingSubscription && setSubscriptionTarget(null)}
              >
                <div
                  className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-extrabold text-stone-900">
                        {subscriptionTarget.nextActive
                          ? "Enable Restaurant Subscription?"
                          : "Disable Restaurant Subscription?"}
                      </h2>
                      <p className="mt-0.5 text-xs font-medium text-stone-500">
                        {subscriptionTarget.restaurant.name} ·{" "}
                        {subscriptionTarget.restaurant.owner_email}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={togglingSubscription}
                      onClick={() => setSubscriptionTarget(null)}
                      aria-label="Close confirmation modal"
                      className="rounded-xl p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <div
                    className={`mt-4 rounded-2xl border p-4 text-xs ${
                      subscriptionTarget.nextActive
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                        : "border-red-200 bg-red-50 text-red-900"
                    }`}
                  >
                    {subscriptionTarget.nextActive
                      ? "Enabling the subscription will restore owner access to menus, QR codes, and live orders, and make the restaurant's public QR menus accessible again."
                      : "Disabling the subscription will immediately block the restaurant owner from accessing their restaurant workspace and take their public QR menus and ordering offline."}
                  </div>

                  {error && (
                    <div className="mt-3 rounded-xl bg-red-50 p-3 text-xs font-bold text-red-700">
                      {error}
                    </div>
                  )}

                  <div className="mt-5 flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      disabled={togglingSubscription}
                      onClick={() => setSubscriptionTarget(null)}
                      className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100 disabled:opacity-60"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={togglingSubscription}
                      onClick={handleConfirmSubscriptionToggle}
                      className={`rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-60 ${
                        subscriptionTarget.nextActive
                          ? "bg-emerald-600 hover:bg-emerald-700"
                          : "bg-red-600 hover:bg-red-700"
                      }`}
                    >
                      {togglingSubscription
                        ? "Updating..."
                        : subscriptionTarget.nextActive
                          ? "Confirm Enable"
                          : "Confirm Disable"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Review Modal (FR-AD-04, FR-AD-05, FR-AD-07) */}
            {selectedRestaurant && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
                onClick={() => setSelectedRestaurant(null)}
              >
                <div
                  className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="text-lg font-extrabold text-stone-900">
                          {selectedRestaurant.name}
                        </h2>
                        <StatusBadge status={selectedRestaurant.status} />
                      </div>
                      <p className="mt-0.5 font-mono text-xs text-stone-500">
                        /m/{selectedRestaurant.slug} · {selectedRestaurant.currency}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedRestaurant(null)}
                      aria-label="Close review modal"
                      className="rounded-xl p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                <div className="mt-4 space-y-2 rounded-2xl bg-stone-50 p-4 text-xs">
                  <p>
                    <strong>Owner:</strong> {selectedRestaurant.owner_name} (
                    {selectedRestaurant.owner_email} ·{" "}
                    {selectedRestaurant.owner_phone})
                  </p>
                  <p>
                    <strong>Address:</strong> {selectedRestaurant.address}
                  </p>
                  <p>
                    <strong>Contact:</strong> {selectedRestaurant.contact_phone}{" "}
                    · {selectedRestaurant.contact_email}
                  </p>
                  {selectedRestaurant.status === "approved" && (
                    <Link
                      href={`/m/${selectedRestaurant.slug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 font-bold text-brand-600 hover:underline"
                    >
                      Inspect Public Menu <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                </div>

                {error && (
                  <div className="mt-3 rounded-xl bg-red-50 p-3 text-xs font-bold text-red-700">
                    {error}
                  </div>
                )}

                <div className="mt-4">
                  <label className="block text-xs font-bold text-stone-700">
                    Decision Reason / Review Notes (Mandatory for Reject,
                    Request Changes, Suspend)
                  </label>
                  <textarea
                    rows={3}
                    value={decisionReason}
                    onChange={(e) => setDecisionReason(e.target.value)}
                    placeholder="Enter clear reason or requested corrections for the owner..."
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                  />
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {selectedRestaurant.status !== "approved" && (
                    <button
                      type="button"
                      onClick={() =>
                        handleDecision(
                          selectedRestaurant.status === "suspended"
                            ? "reinstate"
                            : "approve"
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      {selectedRestaurant.status === "suspended" ? (
                        <>
                          <RotateCcw className="h-3.5 w-3.5" /> Reinstate
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                        </>
                      )}
                    </button>
                  )}

                  {(selectedRestaurant.status === "pending" ||
                    selectedRestaurant.status === "approved") && (
                    <button
                      type="button"
                      onClick={() => handleDecision("request_changes")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-600"
                    >
                      <MessageSquareWarning className="h-3.5 w-3.5" /> Request
                      Changes
                    </button>
                  )}

                  {selectedRestaurant.status === "pending" && (
                    <button
                      type="button"
                      onClick={() => handleDecision("reject")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-700"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                  )}

                  {selectedRestaurant.status === "approved" && (
                    <button
                      type="button"
                      onClick={() => handleDecision("suspend")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-700"
                    >
                      <Ban className="h-3.5 w-3.5" /> Suspend
                    </button>
                  )}
                </div>

                {/* Submission History */}
                <div className="mt-6 border-t border-stone-100 pt-4">
                  <p className="text-xs font-bold text-stone-700">
                    Submission & Status History
                  </p>
                  <div className="mt-2 max-h-40 space-y-2 overflow-y-auto text-xs">
                    {selectedHistory.map((h) => (
                      <div key={h.id} className="rounded-lg bg-stone-50 p-2">
                        <span className="font-bold">
                          {h.to_status.toUpperCase()}
                        </span>
                        {h.reason && (
                          <span className="text-stone-600"> — {h.reason}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TEMPLATES MANAGER (FR-AD-08) */}
        {tab === "templates" && (
          <div className="mt-6 space-y-8">
            {/* Top: Tap or Drag & Drop Template Studio */}
            <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
                <div>
                  <h2 className="flex items-center gap-2 text-lg font-extrabold text-stone-900">
                    <Sparkles className="h-5 w-5 text-brand-600" />
                    Template Studio
                  </h2>
                  <p className="mt-0.5 text-xs text-stone-500">
                    Tap any preset, color, layout, or font below — or drag &amp; drop them onto the live preview canvas.
                  </p>
                </div>
              </div>

              <div className="mt-5 grid gap-6 lg:grid-cols-12">
                {/* Left: Tappable & Draggable Building Blocks */}
                <div className="space-y-5 lg:col-span-7">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                      1. Tap or Drag a Style Preset
                    </p>
                    <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                      {TEMPLATE_PRESETS.map((preset) => {
                        const selected = tplName === preset.name;
                        return (
                          <button
                            key={preset.name}
                            type="button"
                            draggable
                            onDragStart={(e) =>
                              e.dataTransfer.setData(
                                "application/json",
                                JSON.stringify({ kind: "preset", preset })
                              )
                            }
                            onClick={() =>
                              applyStudioBlock({ kind: "preset", preset })
                            }
                            className={`group flex flex-col justify-between rounded-2xl border p-3 text-left transition ${
                              selected
                                ? "border-brand-500 bg-brand-50/60 ring-2 ring-brand-500/20"
                                : "border-stone-200 bg-stone-50/70 hover:border-stone-300 hover:bg-white"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className="h-3.5 w-3.5 shrink-0 rounded-full shadow-sm"
                                style={{ backgroundColor: preset.color }}
                              />
                              <GripVertical className="h-3.5 w-3.5 text-stone-300 group-hover:text-stone-500" />
                            </div>
                            <div className="mt-2">
                              <p className="text-xs font-extrabold text-stone-900">
                                {preset.name}
                              </p>
                              <p className="text-[11px] font-medium text-stone-500">
                                {preset.tag} · {preset.mode}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                      2. Tap or Drag Accent Color
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {COLOR_SWATCHES.map((swatch) => (
                        <button
                          key={swatch.hex}
                          type="button"
                          draggable
                          onDragStart={(e) =>
                            e.dataTransfer.setData(
                              "application/json",
                              JSON.stringify({ kind: "color", value: swatch.hex })
                            )
                          }
                          onClick={() =>
                            applyStudioBlock({ kind: "color", value: swatch.hex })
                          }
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                            tplColor.toLowerCase() === swatch.hex
                              ? "border-stone-900 bg-stone-900 text-white"
                              : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                          }`}
                        >
                          <span
                            className="h-3 w-3 rounded-full"
                            style={{ backgroundColor: swatch.hex }}
                          />
                          {swatch.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                        3. Mode
                      </p>
                      <div className="mt-2 flex gap-1.5">
                        {(["light", "dark"] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            draggable
                            onDragStart={(e) =>
                              e.dataTransfer.setData(
                                "application/json",
                                JSON.stringify({ kind: "mode", value: m })
                              )
                            }
                            onClick={() =>
                              applyStudioBlock({ kind: "mode", value: m })
                            }
                            className={`flex-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold capitalize transition ${
                              tplMode === m
                                ? "border-stone-900 bg-stone-900 text-white"
                                : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                            }`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                        4. Layout
                      </p>
                      <div className="mt-2 flex gap-1.5">
                        {(["cards", "classic", "compact"] as const).map((l) => (
                          <button
                            key={l}
                            type="button"
                            draggable
                            onDragStart={(e) =>
                              e.dataTransfer.setData(
                                "application/json",
                                JSON.stringify({ kind: "layout", value: l })
                              )
                            }
                            onClick={() =>
                              applyStudioBlock({ kind: "layout", value: l })
                            }
                            className={`flex-1 rounded-xl border px-2 py-1.5 text-[11px] font-bold capitalize transition ${
                              tplLayout === l
                                ? "border-stone-900 bg-stone-900 text-white"
                                : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                            }`}
                          >
                            {l}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                        5. Font
                      </p>
                      <div className="mt-2 flex gap-1.5">
                        {(["sans", "serif", "display"] as const).map((f) => (
                          <button
                            key={f}
                            type="button"
                            draggable
                            onDragStart={(e) =>
                              e.dataTransfer.setData(
                                "application/json",
                                JSON.stringify({ kind: "font", value: f })
                              )
                            }
                            onClick={() =>
                              applyStudioBlock({ kind: "font", value: f })
                            }
                            className={`flex-1 rounded-xl border px-2 py-1.5 text-[11px] font-bold capitalize transition ${
                              tplFont === f
                                ? "border-stone-900 bg-stone-900 text-white"
                                : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                            }`}
                          >
                            {f}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right: Live Drop Zone & Form */}
                <form
                  onSubmit={handleCreateTemplate}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDropActive(true);
                  }}
                  onDragLeave={() => setIsDropActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDropActive(false);
                    try {
                      const raw = e.dataTransfer.getData("application/json");
                      if (raw) applyStudioBlock(JSON.parse(raw));
                    } catch {
                      // ignore invalid drop data
                    }
                  }}
                  className={`flex flex-col justify-between space-y-4 rounded-2xl border-2 p-5 transition lg:col-span-5 ${
                    isDropActive
                      ? "border-dashed border-brand-500 bg-brand-50/40 ring-4 ring-brand-500/15"
                      : "border-dashed border-stone-200 bg-stone-50/60"
                  }`}
                >
                  {/* Live Mini Preview */}
                  <div
                    className={`rounded-2xl border p-4 shadow-sm transition ${
                      tplMode === "dark"
                        ? "border-stone-800 bg-stone-900 text-stone-100"
                        : "border-stone-200 bg-white text-stone-900"
                    } ${
                      tplFont === "serif"
                        ? "font-serif"
                        : tplFont === "display"
                          ? "tracking-tight"
                          : "font-sans"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white"
                        style={{ backgroundColor: tplColor }}
                      >
                        {tplTag || "Category"}
                      </span>
                      <span className="text-[10px] font-semibold uppercase opacity-60">
                        {tplLayout} · {tplFont}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-extrabold">
                      {tplName || "Drop a preset or type name"}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] opacity-75">
                      {tplDesc || "Your live menu template preview updates as you tap or drop."}
                    </p>
                    <div
                      className={`mt-3 grid gap-1.5 ${
                        tplLayout === "cards" ? "grid-cols-2" : "grid-cols-1"
                      }`}
                    >
                      <div
                        className={`rounded-lg border px-2.5 py-1.5 text-[10px] font-semibold ${
                          tplMode === "dark"
                            ? "border-stone-700 bg-stone-800"
                            : "border-stone-100 bg-stone-50"
                        }`}
                      >
                        Signature Dish · $14
                      </div>
                      <div
                        className={`rounded-lg border px-2.5 py-1.5 text-[10px] font-semibold ${
                          tplMode === "dark"
                            ? "border-stone-700 bg-stone-800"
                            : "border-stone-100 bg-stone-50"
                        }`}
                      >
                        Chef Special · $18
                      </div>
                    </div>
                  </div>

                  {/* Quick Edit Fields */}
                  <div className="space-y-2.5">
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <input
                        required
                        value={tplName}
                        onChange={(e) => setTplName(e.target.value)}
                        placeholder="Template name"
                        className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold"
                      />
                      <input
                        required
                        value={tplTag}
                        onChange={(e) => setTplTag(e.target.value)}
                        placeholder="Category tag"
                        className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold"
                      />
                    </div>
                    <textarea
                      required
                      rows={2}
                      value={tplDesc}
                      onChange={(e) => setTplDesc(e.target.value)}
                      placeholder="Short description"
                      className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs"
                    />
                    <div className="flex items-center justify-between gap-3">
                      <label className="flex items-center gap-2 text-xs font-bold text-stone-700">
                        <span>Custom Color:</span>
                        <input
                          type="color"
                          value={tplColor}
                          onChange={(e) => setTplColor(e.target.value)}
                          className="h-7 w-10 cursor-pointer rounded border border-stone-200 bg-white"
                        />
                      </label>
                      <button
                        type="submit"
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-700"
                      >
                        <Plus className="h-4 w-4" /> Create Template
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </div>

            {/* Bottom: Created Templates Grid */}
            <div>
              <h3 className="text-sm font-extrabold text-stone-900">
                Created Templates ({templates.length})
              </h3>
              <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {templates.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="font-extrabold">{t.name}</h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          t.is_active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-stone-200 text-stone-600"
                        }`}
                      >
                        {t.is_active ? "Active" : "Inactive"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-brand-700">
                      {t.category_tag}
                    </p>
                    <p className="mt-1.5 text-xs text-stone-600">
                      {t.description}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleTemplate(t)}
                      className="flex-1 rounded-xl border border-stone-200 py-2 text-xs font-bold hover:bg-stone-50"
                    >
                      {t.is_active ? "Deactivate Template" : "Activate Template"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTemplateTarget(t)}
                      aria-label={`Delete ${t.name}`}
                      title="Delete template"
                      className="inline-flex items-center justify-center rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              </div>
            </div>

            {deleteTemplateTarget && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
                onClick={() => !deletingTemplate && setDeleteTemplateTarget(null)}
              >
                <div
                  className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-extrabold text-stone-900">
                        Delete Template?
                      </h2>
                      <p className="mt-0.5 text-xs font-medium text-stone-500">
                        {deleteTemplateTarget.name} · {deleteTemplateTarget.category_tag}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={deletingTemplate}
                      onClick={() => setDeleteTemplateTarget(null)}
                      aria-label="Close delete template modal"
                      className="rounded-xl p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-900">
                    Are you sure you want to permanently delete this template?
                    Existing menus using it will keep their theme settings, but
                    the template will no longer be available for new menus.
                  </p>

                  <div className="mt-5 flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      disabled={deletingTemplate}
                      onClick={() => setDeleteTemplateTarget(null)}
                      className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100 disabled:opacity-60"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={deletingTemplate}
                      onClick={handleConfirmDeleteTemplate}
                      className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60"
                    >
                      {deletingTemplate ? "Deleting..." : "Delete Template"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ABUSE REPORTS QUEUE (FR-AD-10) */}
        {tab === "abuse" && (
          <div className="mt-6 space-y-3">
            {reports.length === 0 ? (
              <div className="rounded-3xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-500">
                No abuse reports have been filed.
              </div>
            ) : (
              reports.map((rep) => (
                <div
                  key={rep.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-5"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold">
                        {rep.restaurant_name}
                      </span>
                      <StatusBadge status={rep.status} />
                    </div>
                    <p className="mt-1 text-xs font-semibold text-red-700">
                      Reason: {rep.reason}
                    </p>
                    {rep.details && (
                      <p className="mt-0.5 text-xs text-stone-600">
                        {rep.details}
                      </p>
                    )}
                  </div>
                  {rep.status === "open" && (
                    <div className="flex flex-wrap gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => handleAbuseAction(rep.id, "dismiss")}
                        className="rounded-xl border border-stone-200 px-3 py-1.5 font-bold"
                      >
                        Dismiss
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleAbuseAction(rep.id, "unpublish_menus")
                        }
                        className="rounded-xl bg-amber-500 px-3 py-1.5 font-bold text-white"
                      >
                        Unpublish Menus
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleAbuseAction(rep.id, "suspend_restaurant")
                        }
                        className="rounded-xl bg-red-600 px-3 py-1.5 font-bold text-white"
                      >
                        Suspend Restaurant
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* IMMUTABLE AUDIT LOG (FR-AD-11) */}
        {tab === "audit" && (
          <div className="mt-6 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-200 bg-stone-50 text-stone-500">
                <tr>
                  <th className="px-4 py-3 font-bold">Time</th>
                  <th className="px-4 py-3 font-bold">Actor</th>
                  <th className="px-4 py-3 font-bold">Action</th>
                  <th className="px-4 py-3 font-bold">Target</th>
                  <th className="px-4 py-3 font-bold">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-3 text-stone-500">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-semibold">
                      {log.actor_email || "System"}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-brand-700">
                      {log.action}
                    </td>
                    <td className="px-4 py-3 font-mono text-stone-600">
                      {log.target_type}:{log.target_id.slice(0, 12)}
                    </td>
                    <td className="px-4 py-3 text-stone-700">
                      {log.reason || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* PLATFORM ANALYTICS (FR-SA-05) */}
        {tab === "analytics" && (
          <div className="mt-6 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-extrabold">
              Top Restaurants by Anonymous QR Scans
            </h2>
            <div className="mt-4 space-y-2.5">
              {topScans.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-xl border border-stone-100 bg-stone-50 px-4 py-3 text-xs"
                >
                  <div>
                    <span className="font-bold text-stone-900">{r.name}</span>
                    <span className="ml-2 font-mono text-stone-500">
                      /m/{r.slug}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={r.status} />
                    <span className="font-extrabold text-brand-700">
                      {r.scan_count} scans
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
