"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, CheckSquare, Square, QrCode, FileArchive, FileText } from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { useOwner } from "@/components/owner/OwnerContext";
import {
  EmptyState,
  LoadingSkeleton,
  PageHeader,
  RestaurantContextRequired,
} from "@/components/owner/ui";
import type { QRCodeRecord } from "@/types/menu";

export default function BulkQrDownloadPage() {
  const { selectedRestaurant, selectedRestaurantId, notify, notifyError } = useOwner();
  const [qrCodes, setQrCodes] = useState<QRCodeRecord[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [layout, setLayout] = useState<"tent" | "sheet" | "a4">("sheet");
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!selectedRestaurantId) {
      setQrCodes([]);
      setSelectedIds([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/restaurants/${selectedRestaurantId}`);
      if (res.ok) {
        const data = await res.json();
        const list: QRCodeRecord[] = data.qrCodes || [];
        setQrCodes(list);
        setSelectedIds(list.map((q) => q.id));
      }
    } finally {
      setLoading(false);
    }
  }, [selectedRestaurantId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggle = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectAll = () => setSelectedIds(qrCodes.map((q) => q.id));
  const selectNone = () => setSelectedIds([]);

  const handleExport = async (format: "pdf" | "zip") => {
    const selectedQrs = qrCodes.filter((q) => selectedIds.includes(q.id));
    if (selectedQrs.length === 0) {
      notifyError("Select at least one QR code to export.");
      return;
    }
    const targetMenuId = selectedQrs[0].menu_id;
    const sameMenuIds = selectedQrs
      .filter((q) => q.menu_id === targetMenuId)
      .map((q) => q.id);

    setExporting(format);
    try {
      const url = `/api/menus/${targetMenuId}/qr-bulk?format=${format}&layout=${layout}&qrIds=${encodeURIComponent(
        sameMenuIds.join(",")
      )}`;
      const res = await fetch(url);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        notifyError(err.error || "Export failed.");
        return;
      }
      const blob = await res.blob();
      const dlUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = dlUrl;
      a.download = `${selectedRestaurant?.slug || "menupulse"}-qr-codes.${format}`;
      a.click();
      URL.revokeObjectURL(dlUrl);
      notify(`Exported ${sameMenuIds.length} QR code(s) as ${format.toUpperCase()}.`);
    } catch {
      notifyError("Network error during export.");
    } finally {
      setExporting(null);
    }
  };

  return (
    <OwnerShell
      breadcrumb={[
        { label: "QR & Table Management" },
        { label: "Bulk QR Download" },
      ]}
    >
      <PageHeader
        title="Bulk QR Download"
        subtitle="Select multiple table QR codes and export print-ready PDF sheets, table tents, or ZIP archives."
      />

      {!selectedRestaurantId ? (
        <RestaurantContextRequired featureName="Bulk QR Download" />
      ) : loading ? (
        <LoadingSkeleton rows={4} />
      ) : qrCodes.length === 0 ? (
        <EmptyState
          icon={<QrCode className="h-6 w-6" />}
          title="No QR codes to export"
          description="Generate QR codes on the QR Codes page before running a bulk export."
        />
      ) : (
        <div className="space-y-6">
          {/* Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <button
                type="button"
                onClick={selectAll}
                className="rounded-xl border border-stone-200 px-3 py-1.5 font-bold text-stone-700 hover:bg-stone-50"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={selectNone}
                className="rounded-xl border border-stone-200 px-3 py-1.5 font-bold text-stone-700 hover:bg-stone-50"
              >
                Clear Selection
              </button>
              <span className="font-semibold text-stone-500">
                {selectedIds.length} of {qrCodes.length} selected
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={layout}
                onChange={(e) =>
                  setLayout(e.target.value as "tent" | "sheet" | "a4")
                }
                aria-label="PDF print layout"
                className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold"
              >
                <option value="sheet">Printable Sheet (6 per A4 page)</option>
                <option value="tent">Table Tent Cards (1 per A5 page)</option>
                <option value="a4">Full-Page Posters (A4)</option>
              </select>

              <button
                type="button"
                disabled={Boolean(exporting) || selectedIds.length === 0}
                onClick={() => handleExport("pdf")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                <FileText className="h-3.5 w-3.5" />
                {exporting === "pdf" ? "Generating PDF..." : "Download PDF"}
              </button>
              <button
                type="button"
                disabled={Boolean(exporting) || selectedIds.length === 0}
                onClick={() => handleExport("zip")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white hover:bg-stone-800 disabled:opacity-60"
              >
                <FileArchive className="h-3.5 w-3.5" />
                {exporting === "zip" ? "Bundling ZIP..." : "Download ZIP"}
              </button>
            </div>
          </div>

          {/* Selection Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {qrCodes.map((qr) => {
              const checked = selectedIds.includes(qr.id);
              return (
                <button
                  key={qr.id}
                  type="button"
                  onClick={() => toggle(qr.id)}
                  className={`flex flex-col items-center rounded-2xl border p-4 text-center transition ${
                    checked
                      ? "border-brand-500 bg-brand-50/40 ring-2 ring-brand-500/20"
                      : "border-stone-200 bg-white hover:border-stone-300"
                  }`}
                >
                  <div className="flex w-full items-center justify-between text-xs">
                    <span className="font-bold text-stone-900">
                      {qr.table_label ? `Table ${qr.table_label}` : "Main Menu"}
                    </span>
                    {checked ? (
                      <CheckSquare className="h-4 w-4 text-brand-600" />
                    ) : (
                      <Square className="h-4 w-4 text-stone-300" />
                    )}
                  </div>
                  <img
                    src={`/api/qr/${qr.id}/download?format=png`}
                    alt={qr.table_label || "Main Menu QR"}
                    className="my-3 h-28 w-28 rounded-lg bg-white p-1 border border-stone-100"
                  />
                  <span className="text-[10px] font-medium text-stone-500 truncate max-w-full">
                    {qr.menu_name || "Menu"}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="flex items-center gap-1.5 text-[11px] text-stone-500">
            <Download className="h-3.5 w-3.5" /> Printable PDF exports include your
            restaurant name, table label, and quiet white margins for reliable
            scanning.
          </p>
        </div>
      )}
    </OwnerShell>
  );
}
