"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Flag,
  Clock,
  CheckCircle2,
  XCircle,
  Eye,
  X,
} from "lucide-react";
import {
  AdminStatusBadge,
  DataTable,
  EmptyState,
  FilterBar,
  KpiCard,
  SearchInput,
  useToast,
  type DataTableColumn,
} from "@/components/admin/AdminUI";

interface ReportRow {
  id: string;
  restaurant_id: string;
  restaurant_name: string;
  restaurant_slug: string;
  restaurant_status: string;
  reason: string;
  details: string | null;
  status: "open" | "resolved" | "dismissed";
  resolution_notes: string | null;
  created_at: string;
  resolved_at: string | null;
}

function formatDateTime(d: string | null): string {
  if (!d) return "—";
  const parsed = new Date(d);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminReportsPage() {
  const toast = useToast();
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQ, setSearchQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [selectedReport, setSelectedReport] = useState<ReportRow | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState("");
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

  const openDetailModal = (report: ReportRow) => {
    setSelectedReport(report);
    setResolutionNotes(report.resolution_notes || "");
  };

  const handleAction = async (
    reportId: string,
    action: "resolve" | "dismiss",
    notes?: string
  ) => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/abuse-reports", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportId,
          action,
          notes: notes?.trim() || undefined,
        }),
      });
      if (!res.ok) {
        toast.error("Failed to update report");
        return;
      }
      toast.success(action === "resolve" ? "Report resolved" : "Report dismissed");
      setSelectedReport(null);
      setResolutionNotes("");
      await loadReports();
    } finally {
      setSubmitting(false);
    }
  };

  const filteredReports = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return reports.filter((r) => {
      const matchQ =
        !q ||
        r.restaurant_name.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q) ||
        (r.details || "").toLowerCase().includes(q);
      const matchStatus = statusFilter === "all" || r.status === statusFilter;
      return matchQ && matchStatus;
    });
  }, [reports, searchQ, statusFilter]);

  const openCount = reports.filter((r) => r.status === "open").length;
  const resolvedCount = reports.filter((r) => r.status === "resolved").length;
  const dismissedCount = reports.filter((r) => r.status === "dismissed").length;

  const columns: DataTableColumn<ReportRow>[] = [
    {
      key: "restaurant",
      header: "Restaurant",
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.restaurant_name}</p>
          <p className="text-xs text-slate-500">/{r.restaurant_slug}</p>
        </div>
      ),
    },
    {
      key: "reason",
      header: "Report",
      render: (r) => (
        <div className="max-w-[320px]">
          <p className="truncate font-semibold text-slate-900">{r.reason}</p>
          <p className="truncate text-xs text-slate-500">
            {r.details || "No additional details"}
          </p>
        </div>
      ),
    },
    {
      key: "date",
      header: "Submitted",
      render: (r) => (
        <span className="text-xs text-slate-600">{formatDateTime(r.created_at)}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <AdminStatusBadge
          status={
            r.status === "resolved"
              ? "approved"
              : r.status === "dismissed"
                ? "draft"
                : "pending"
          }
          label={r.status}
        />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (r) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openDetailModal(r);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Eye className="h-3.5 w-3.5" /> View
          </button>
          {r.status === "open" && (
            <>
              <button
                type="button"
                disabled={submitting}
                onClick={(e) => {
                  e.stopPropagation();
                  handleAction(r.id, "resolve");
                }}
                className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                Resolve
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={(e) => {
                  e.stopPropagation();
                  handleAction(r.id, "dismiss");
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
              >
                Dismiss
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Owner Reports
        </h2>
        <p className="text-xs text-slate-500">
          Review issues, requests, and reports submitted by restaurant owners.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Reports"
          value={reports.length}
          tone="primary"
          icon={<Flag className="h-5 w-5" />}
        />
        <KpiCard
          label="Open"
          value={openCount}
          tone="warning"
          icon={<Clock className="h-5 w-5" />}
        />
        <KpiCard
          label="Resolved"
          value={resolvedCount}
          tone="success"
          icon={<CheckCircle2 className="h-5 w-5" />}
        />
        <KpiCard
          label="Dismissed"
          value={dismissedCount}
          tone="default"
          icon={<XCircle className="h-5 w-5" />}
        />
      </div>

      <FilterBar>
        <SearchInput
          value={searchQ}
          onChange={setSearchQ}
          placeholder="Search by restaurant, subject, or details..."
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="open">Open</option>
          <option value="resolved">Resolved</option>
          <option value="dismissed">Dismissed</option>
        </select>
      </FilterBar>

      <DataTable
        columns={columns}
        data={filteredReports}
        rowKey={(r) => r.id}
        loading={loading}
        onRowClick={openDetailModal}
        emptyState={
          <EmptyState
            icon={<Flag className="h-6 w-6" />}
            title="No reports found"
            description="Reports submitted by restaurant owners will appear here."
          />
        }
      />

      {/* Detail Report Pop-up Window (Modal) */}
      {selectedReport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
          onClick={() => setSelectedReport(null)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-6 py-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Report Details
                </p>
                <h3
                  id="report-modal-title"
                  className="mt-0.5 text-base font-bold text-slate-900"
                >
                  {selectedReport.restaurant_name}
                </h3>
                <p className="text-xs text-slate-500">
                  Submitted {formatDateTime(selectedReport.created_at)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <AdminStatusBadge
                  status={
                    selectedReport.status === "resolved"
                      ? "approved"
                      : selectedReport.status === "dismissed"
                        ? "draft"
                        : "pending"
                  }
                  label={selectedReport.status}
                />
                <button
                  type="button"
                  onClick={() => setSelectedReport(null)}
                  aria-label="Close modal"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-4 px-6 py-5 text-sm">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Subject / Reason
                </p>
                <p className="mt-1 font-semibold text-slate-900">
                  {selectedReport.reason}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Details
                </p>
                <div className="mt-1 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm whitespace-pre-wrap text-slate-700">
                  {selectedReport.details || "No additional details provided."}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Admin Resolution Notes {selectedReport.status === "open" ? "(optional)" : ""}
                </label>
                {selectedReport.status === "open" ? (
                  <textarea
                    rows={3}
                    value={resolutionNotes}
                    onChange={(e) => setResolutionNotes(e.target.value)}
                    placeholder="Add a note for this resolution or dismissal..."
                    className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                ) : (
                  <p className="mt-1 text-sm text-slate-600">
                    {selectedReport.resolution_notes || "—"}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-3.5">
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              {selectedReport.status === "open" && (
                <>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() =>
                      handleAction(selectedReport.id, "dismiss", resolutionNotes)
                    }
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() =>
                      handleAction(selectedReport.id, "resolve", resolutionNotes)
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Resolve
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
