"use client";

import { useCallback, useEffect, useState } from "react";
import { Flag, Send, Clock, CheckCircle2, XCircle } from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { useOwner } from "@/components/owner/OwnerContext";
import { EmptyState, LoadingSkeleton, PageHeader } from "@/components/owner/ui";

interface OwnerReportRow {
  id: string;
  restaurant_id: string;
  restaurant_name: string;
  reason: string;
  details: string | null;
  status: "open" | "resolved" | "dismissed";
  resolution_notes: string | null;
  created_at: string;
  resolved_at: string | null;
}

const REPORT_CATEGORIES = [
  "Technical Issue",
  "Menu / QR Code Issue",
  "Billing & Subscription",
  "Account / Approval Request",
  "Abuse / Policy Report",
  "Feature Request",
  "Other",
];

function formatDate(d: string | null): string {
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

export default function ReportToAdminPage() {
  const { restaurants, notify } = useOwner();
  const [reports, setReports] = useState<OwnerReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [restaurantId, setRestaurantId] = useState("");
  const [category, setCategory] = useState(REPORT_CATEGORIES[0]);
  const [subject, setSubject] = useState("");
  const [details, setDetails] = useState("");

  useEffect(() => {
    if (!restaurantId && restaurants[0]?.id) {
      setRestaurantId(restaurants[0].id);
    }
  }, [restaurants, restaurantId]);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/owner/reports");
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurantId) {
      notify("Please select a restaurant.");
      return;
    }
    const reasonText = subject.trim()
      ? `[${category}] ${subject.trim()}`
      : category;
    if (details.trim().length < 5) {
      notify("Please describe the issue in at least 5 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/owner/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId,
          reason: reasonText,
          details: details.trim(),
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        notify(err?.error || "Failed to submit report.");
        return;
      }
      notify("Report sent to platform admin.");
      setSubject("");
      setDetails("");
      await loadReports();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <OwnerShell breadcrumb={[{ label: "Account" }, { label: "Report to Admin" }]}>
      <PageHeader
        title="Report to Admin"
        subtitle="Send an issue, concern, or request directly to the platform administrator."
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Submit Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm lg:col-span-5"
        >
          <div className="flex items-center gap-2 text-stone-900">
            <Flag className="h-4 w-4 text-brand-600" />
            <h2 className="text-sm font-bold">Submit a New Report</h2>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-stone-700">
                Restaurant
              </label>
              <select
                value={restaurantId}
                onChange={(e) => setRestaurantId(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 focus:border-brand-500 focus:outline-none"
                required
              >
                {restaurants.length === 0 ? (
                  <option value="">No restaurants available</option>
                ) : (
                  restaurants.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-stone-700">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 focus:border-brand-500 focus:outline-none"
              >
                {REPORT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-stone-700">
                Subject
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary of what you're reporting"
                maxLength={120}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm text-stone-900 focus:border-brand-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-stone-700">
                Details
              </label>
              <textarea
                rows={4}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Explain the issue or request clearly for the platform admin..."
                className="w-full rounded-xl border border-stone-200 p-3 text-sm text-stone-900 focus:border-brand-500 focus:outline-none"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || restaurants.length === 0}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-stone-800 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            {submitting ? "Sending Report..." : "Send Report to Admin"}
          </button>
        </form>

        {/* Submitted Reports History */}
        <div className="space-y-3 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm lg:col-span-7">
          <h2 className="text-sm font-bold text-stone-900">Your Submitted Reports</h2>

          {loading ? (
            <LoadingSkeleton rows={4} />
          ) : reports.length === 0 ? (
            <EmptyState
              icon={<Flag className="h-6 w-6" />}
              title="No reports submitted"
              description="Any report you send to the platform admin will appear here with its status."
            />
          ) : (
            <div className="space-y-2.5">
              {reports.map((rep) => (
                <div
                  key={rep.id}
                  className="rounded-xl border border-stone-200 bg-stone-50/50 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-stone-900">{rep.reason}</p>
                      <p className="text-[11px] font-medium text-stone-500">
                        {rep.restaurant_name} • {formatDate(rep.created_at)}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                        rep.status === "resolved"
                          ? "bg-emerald-100 text-emerald-700"
                          : rep.status === "dismissed"
                            ? "bg-stone-200 text-stone-700"
                            : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {rep.status === "resolved" ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : rep.status === "dismissed" ? (
                        <XCircle className="h-3 w-3" />
                      ) : (
                        <Clock className="h-3 w-3" />
                      )}
                      {rep.status}
                    </span>
                  </div>
                  {rep.details && (
                    <p className="mt-2 whitespace-pre-wrap text-xs text-stone-600">
                      {rep.details}
                    </p>
                  )}
                  {rep.resolution_notes && rep.status !== "open" && (
                    <p className="mt-2 border-t border-stone-200 pt-2 text-[11px] text-stone-500">
                      Admin note: {rep.resolution_notes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </OwnerShell>
  );
}
