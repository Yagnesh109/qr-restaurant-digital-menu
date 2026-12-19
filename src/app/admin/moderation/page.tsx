"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Flag,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Ban,
  RotateCcw,
  ExternalLink,
} from "lucide-react";
import {
  AdminStatusBadge,
  ConfirmDialog,
  DataTable,
  DetailDrawer,
  EmptyState,
  FilterBar,
  KpiCard,
  SearchInput,
  useToast,
  type DataTableColumn,
} from "@/components/admin/AdminUI";

type ModTab = "reports" | "restaurants";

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

function formatDate(d: string | null): string {
  if (!d) return "—";
  const parsed = new Date(d);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export default function ModerationCenterPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<ModTab>("reports");
  const [reports, setReports] = useState<AbuseReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQ, setSearchQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [selectedReport, setSelectedReport] = useState<AbuseReportRow | null>(null);
  const [actionTarget, setActionTarget] = useState<{
    restaurantId: string;
    restaurantName: string;
    decision: "suspend" | "reinstate";
  } | null>(null);
  const [decisionReason, setDecisionReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/abuse-reports");
      if (res.ok) {
        const data = await res.json();
        setReports(data.reports || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const updateReportStatus = async (reportId: string, action: "resolve" | "dismiss") => {
    const res = await fetch("/api/admin/abuse-reports", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportId, action }),
    });
    if (!res.ok) {
      toast.error("Failed to update report");
      return;
    }
    toast.success(`Report ${action === "resolve" ? "resolved" : "dismissed"}`);
    setSelectedReport(null);
    await loadReports();
  };

  const submitRestaurantDecision = async () => {
    if (!actionTarget) return;
    if (actionTarget.decision === "suspend" && decisionReason.trim().length < 3) {
      toast.warning("Reason required", "Please provide a clear reason to suspend this restaurant.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/restaurants/${actionTarget.restaurantId}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision: actionTarget.decision,
          reason: decisionReason.trim() || undefined,
        }),
      });
      if (!res.ok) {
        toast.error("Action failed");
        return;
      }
      toast.success(
        actionTarget.decision === "suspend" ? "Restaurant suspended" : "Restaurant reinstated"
      );
      setActionTarget(null);
      setDecisionReason("");
      await loadReports();
    } finally {
      setSubmitting(false);
    }
  };

  const filteredReports = reports.filter((r) => {
    const q = searchQ.trim().toLowerCase();
    const matchQ =
      !q ||
      r.restaurant_name.toLowerCase().includes(q) ||
      r.reason.toLowerCase().includes(q) ||
      (r.details || "").toLowerCase().includes(q);
    const matchStatus = statusFilter === "all" || r.status === statusFilter;
    return matchQ && matchStatus;
  });

  const reportedRestaurants = useMemo(() => {
    const map = new Map<
      string,
      {
        restaurant_id: string;
        restaurant_name: string;
        restaurant_slug: string;
        restaurant_status: string;
        total_reports: number;
        latest_report: string;
        open_reports: number;
      }
    >();
    for (const r of reports) {
      const existing = map.get(r.restaurant_id);
      if (!existing) {
        map.set(r.restaurant_id, {
          restaurant_id: r.restaurant_id,
          restaurant_name: r.restaurant_name,
          restaurant_slug: r.restaurant_slug,
          restaurant_status: r.restaurant_status,
          total_reports: 1,
          latest_report: r.created_at,
          open_reports: r.status === "open" ? 1 : 0,
        });
      } else {
        existing.total_reports++;
        if (r.status === "open") existing.open_reports++;
        if (new Date(r.created_at).getTime() > new Date(existing.latest_report).getTime()) {
          existing.latest_report = r.created_at;
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => b.total_reports - a.total_reports);
  }, [reports]);

  const openCount = reports.filter((r) => r.status === "open").length;
  const resolvedCount = reports.filter((r) => r.status === "resolved").length;
  const dismissedCount = reports.filter((r) => r.status === "dismissed").length;

  const reportCols: DataTableColumn<AbuseReportRow>[] = [
    { key: "id", header: "Report ID", render: (r) => <span className="font-mono text-xs text-slate-500">{r.id.slice(0, 8)}</span> },
    { key: "restaurant", header: "Reported Restaurant", render: (r) => <span className="font-semibold text-slate-900">{r.restaurant_name}</span> },
    { key: "category", header: "Report Category", render: (r) => <span className="text-xs font-medium text-slate-800">{r.reason}</span> },
    { key: "desc", header: "Description", render: (r) => <span className="block max-w-[220px] truncate text-xs text-slate-500">{r.details || "—"}</span> },
    { key: "date", header: "Submitted", render: (r) => <span className="text-xs text-slate-600">{formatDate(r.created_at)}</span> },
    { key: "status", header: "Status", render: (r) => <AdminStatusBadge status={r.status} /> },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (r) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setSelectedReport(r)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Review
          </button>
          {r.status === "open" && (
            <>
              <button
                type="button"
                onClick={() => updateReportStatus(r.id, "resolve")}
                className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
              >
                Resolve
              </button>
              <button
                type="button"
                onClick={() => updateReportStatus(r.id, "dismiss")}
                className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
              >
                Dismiss
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  const restCols: DataTableColumn<(typeof reportedRestaurants)[number]>[] = [
    { key: "restaurant", header: "Restaurant", render: (r) => <span className="font-semibold text-slate-900">{r.restaurant_name}</span> },
    { key: "total", header: "Total Reports", align: "center", render: (r) => <span className="font-bold text-rose-600">{r.total_reports}</span> },
    { key: "open", header: "Open", align: "center", render: (r) => <span className="font-semibold text-amber-700">{r.open_reports}</span> },
    { key: "latest", header: "Latest Report", render: (r) => <span className="text-xs text-slate-600">{formatDate(r.latest_report)}</span> },
    { key: "status", header: "Current Status", render: (r) => <AdminStatusBadge status={r.restaurant_status} /> },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (r) => (
        <div className="flex items-center justify-end gap-1.5">
          <Link
            href="/admin/business-management"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            View <ExternalLink className="h-3 w-3" />
          </Link>
          {r.restaurant_status === "suspended" ? (
            <button
              type="button"
              onClick={() =>
                setActionTarget({
                  restaurantId: r.restaurant_id,
                  restaurantName: r.restaurant_name,
                  decision: "reinstate",
                })
              }
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <RotateCcw className="h-3 w-3" /> Reinstate
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                setActionTarget({
                  restaurantId: r.restaurant_id,
                  restaurantName: r.restaurant_name,
                  decision: "suspend",
                })
              }
              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700"
            >
              <Ban className="h-3 w-3" /> Suspend
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Moderation Center
        </h2>
        <p className="text-xs text-slate-500">
          Trust &amp; safety triage for abuse reports and flagged restaurants.
        </p>
      </div>

      {/* Two Visible Tabs */}
      <div
        role="tablist"
        aria-label="Moderation sections"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm"
      >
        {(
          [
            { key: "reports", label: "Abuse Reports", icon: Flag, count: openCount },
            { key: "restaurants", label: "Reported Restaurants", icon: AlertTriangle, count: reportedRestaurants.length },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={`flex flex-1 min-w-[180px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all ${
                active
                  ? "bg-gradient-to-r from-[#06B6D4] via-[#2563EB] to-[#6366F1] text-white shadow-md shadow-blue-600/20"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
              <span
                className={`inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                  active
                    ? "bg-white/25 text-white"
                    : tab.count > 0
                      ? "bg-rose-100 text-rose-700"
                      : "bg-slate-200/80 text-slate-700"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {activeTab === "reports" && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Total Reports" value={reports.length} tone="primary" icon={<Flag className="h-5 w-5" />} />
            <KpiCard label="Open Reports" value={openCount} tone={openCount > 0 ? "danger" : "default"} icon={<ShieldAlert className="h-5 w-5" />} />
            <KpiCard label="Dismissed" value={dismissedCount} tone="warning" icon={<Clock className="h-5 w-5" />} />
            <KpiCard label="Resolved Reports" value={resolvedCount} tone="success" icon={<CheckCircle2 className="h-5 w-5" />} />
          </div>

          <FilterBar>
            <SearchInput
              id="mod-search"
              label="Search abuse reports"
              value={searchQ}
              onChange={setSearchQ}
              placeholder="Search restaurant, reason, or details..."
              className="w-full sm:w-80"
            />
            <div className="flex flex-wrap gap-1.5">
              {["all", "open", "resolved", "dismissed"].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${
                    statusFilter === s ? "bg-[#0B1228] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </FilterBar>

          <DataTable
            columns={reportCols}
            data={filteredReports}
            rowKey={(r) => r.id}
            loading={loading}
            onRowClick={(r) => setSelectedReport(r)}
            emptyState={
              <EmptyState
                icon={<CheckCircle2 className="h-7 w-7 text-emerald-500" />}
                title="No abuse reports found"
                description="Your platform is clean right now."
              />
            }
          />
        </div>
      )}

      {activeTab === "restaurants" && (
        <DataTable
          columns={restCols}
          data={reportedRestaurants}
          rowKey={(r) => r.restaurant_id}
          loading={loading}
          emptyState={
            <EmptyState
              icon={<ShieldAlert className="h-7 w-7 text-emerald-500" />}
              title="No reported restaurants"
            />
          }
        />
      )}

      {/* Report Detail Drawer */}
      <DetailDrawer
        open={Boolean(selectedReport)}
        title={selectedReport?.restaurant_name || "Report Details"}
        subtitle={selectedReport ? `Report #${selectedReport.id.slice(0, 8)}` : undefined}
        onClose={() => setSelectedReport(null)}
        footer={
          selectedReport && selectedReport.status === "open" && (
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => updateReportStatus(selectedReport.id, "dismiss")}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Dismiss
              </button>
              <button
                type="button"
                onClick={() => updateReportStatus(selectedReport.id, "resolve")}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Resolve Report
              </button>
            </div>
          )
        }
      >
        {selectedReport && (
          <div className="space-y-4 text-xs text-slate-700">
            <AdminStatusBadge status={selectedReport.status} />
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p><strong>Category:</strong> {selectedReport.reason}</p>
              <p><strong>Details:</strong> {selectedReport.details || "No additional details provided."}</p>
              <p><strong>Submitted:</strong> {formatDate(selectedReport.created_at)}</p>
              <p><strong>Restaurant Status:</strong> {selectedReport.restaurant_status}</p>
            </div>
          </div>
        )}
      </DetailDrawer>

      {/* Suspend / Reinstate Confirmation */}
      <ConfirmDialog
        open={Boolean(actionTarget)}
        title={actionTarget?.decision === "suspend" ? "Suspend Restaurant" : "Reinstate Restaurant"}
        description={`Are you sure you want to ${actionTarget?.decision} "${actionTarget?.restaurantName}"?`}
        confirmLabel={actionTarget?.decision === "suspend" ? "Suspend" : "Reinstate"}
        variant={actionTarget?.decision === "suspend" ? "danger" : "primary"}
        loading={submitting}
        onConfirm={submitRestaurantDecision}
        onCancel={() => {
          setActionTarget(null);
          setDecisionReason("");
        }}
      >
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Reason {actionTarget?.decision === "suspend" ? "(required)" : "(optional)"}
          </label>
          <textarea
            rows={3}
            value={decisionReason}
            onChange={(e) => setDecisionReason(e.target.value)}
            placeholder="Provide a clear moderation reason..."
            className="w-full rounded-xl border border-slate-200 p-2.5 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
      </ConfirmDialog>
    </div>
  );
}
