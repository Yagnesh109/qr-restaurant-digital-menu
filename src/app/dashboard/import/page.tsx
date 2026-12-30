"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  AlertTriangle,
  History,
} from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { useOwner } from "@/components/owner/OwnerContext";
import {
  EmptyState,
  PageHeader,
  RestaurantContextRequired,
} from "@/components/owner/ui";
import { formatPrice } from "@/lib/currency";
import type { CurrencyCode, ImportJobRecord, MenuRecord } from "@/types/menu";

interface ValidRow {
  rowNumber: number;
  category: string;
  itemName: string;
  description: string;
  pricePaise: number;
  isVeg: boolean;
  isAvailable: boolean;
  imageUrl: string | null;
}

interface ValidationResult {
  totalRows: number;
  validRows: ValidRow[];
  errors: Array<{ rowNumber: number; field: string; message: string }>;
  duplicateWarnings: string[];
}

export default function MenuImportPage() {
  const { selectedRestaurant, selectedRestaurantId, notify, notifyError } = useOwner();
  const [menus, setMenus] = useState<MenuRecord[]>([]);
  const [menuId, setMenuId] = useState("");
  const [jobs, setJobs] = useState<ImportJobRecord[]>([]);

  const [stage, setStage] = useState<1 | 2 | 3>(1);
  const [uploading, setUploading] = useState(false);
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [importMode, setImportMode] = useState<"append" | "replace">("append");
  const [committing, setCommitting] = useState(false);
  const [importedMsg, setImportedMsg] = useState<string | null>(null);

  const loadContext = useCallback(async () => {
    if (!selectedRestaurantId) {
      setMenus([]);
      setJobs([]);
      return;
    }
    const [mRes, jRes] = await Promise.all([
      fetch(`/api/restaurants/${selectedRestaurantId}/menus`),
      fetch(`/api/restaurants/${selectedRestaurantId}/import-jobs`),
    ]);
    if (mRes.ok) {
      const mData = await mRes.json();
      const list: MenuRecord[] = mData.menus || [];
      setMenus(list);
      setMenuId((prev) =>
        prev && list.some((m) => m.id === prev) ? prev : list[0]?.id || ""
      );
    }
    if (jRes.ok) {
      const jData = await jRes.json();
      setJobs(jData.jobs || []);
    }
  }, [selectedRestaurantId]);

  useEffect(() => {
    loadContext();
  }, [loadContext]);

  const handleFileUpload = async (file: File) => {
    if (!menuId) {
      notifyError("Select a target menu first.");
      return;
    }
    setUploading(true);
    setImportedMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/menus/${menuId}/import`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        notifyError(data.error || "Failed to parse spreadsheet.");
      } else {
        setValidation(data);
        setStage(2);
        await loadContext();
      }
    } finally {
      setUploading(false);
    }
  };

  const handleDownloadErrors = () => {
    if (!validation || validation.errors.length === 0) return;
    const csv = [
      "row_number,field,message",
      ...validation.errors.map(
        (e) => `${e.rowNumber},"${e.field}","${e.message.replace(/"/g, '""')}"`
      ),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "import-errors.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCommitImport = async () => {
    if (!validation || validation.validRows.length === 0 || !menuId) return;
    setCommitting(true);
    try {
      const res = await fetch(`/api/menus/${menuId}/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: importMode,
          rows: validation.validRows,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notifyError(data.error || "Import failed.");
      } else {
        setImportedMsg(data.message);
        setStage(3);
        notify(data.message);
        await loadContext();
      }
    } finally {
      setCommitting(false);
    }
  };

  const currency = (selectedRestaurant?.currency || "INR") as CurrencyCode;

  return (
    <OwnerShell
      breadcrumb={[
        { label: "Menu Management" },
        { label: "Menu Import (CSV/Excel)" },
      ]}
    >
      <PageHeader
        title="Menu Import (CSV / Excel)"
        subtitle="Upload, validate row by row, inspect errors, and import valid dishes into your menu."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {menus.length > 0 && (
              <select
                value={menuId}
                onChange={(e) => setMenuId(e.target.value)}
                aria-label="Target menu"
                className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-800"
              >
                {menus.map((m) => (
                  <option key={m.id} value={m.id}>
                    Target: {m.name}
                  </option>
                ))}
              </select>
            )}
            <a
              href="/api/import/sample"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
            >
              <Download className="h-3.5 w-3.5" /> Sample CSV
            </a>
          </div>
        }
      />

      {!selectedRestaurantId ? (
        <RestaurantContextRequired featureName="Menu Import" />
      ) : menus.length === 0 ? (
        <EmptyState
          icon={<FileSpreadsheet className="h-6 w-6" />}
          title="Create a menu first"
          description="Add a menu under All Menus before importing CSV or Excel items."
        />
      ) : (
        <div className="space-y-6">
          {/* 3-Stage Stepper */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { id: 1, label: "1. Upload File" },
              { id: 2, label: "2. Validate & Preview" },
              { id: 3, label: "3. Import Complete" },
            ].map((s) => (
              <div
                key={s.id}
                className={`rounded-2xl border px-4 py-3 text-xs font-bold ${
                  stage === s.id
                    ? "border-brand-500 bg-brand-50 text-brand-800"
                    : stage > s.id
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-stone-200 bg-white text-stone-500"
                }`}
              >
                {s.label}
              </div>
            ))}
          </div>

          {stage === 1 && (
            <div className="rounded-3xl border-2 border-dashed border-stone-300 bg-white p-10 text-center">
              <Upload className="mx-auto h-10 w-10 text-brand-500" />
              <h2 className="mt-3 text-base font-extrabold text-stone-900">
                Upload a .csv or .xlsx menu file
              </h2>
              <p className="mx-auto mt-1 max-w-md text-xs text-stone-500">
                Maximum 2 MB, up to 1,000 rows. Invalid rows are flagged and
                never silently imported.
              </p>
              <label className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-700">
                <FileSpreadsheet className="h-4 w-4" />
                {uploading ? "Validating file..." : "Choose CSV / Excel File"}
                <input
                  type="file"
                  accept=".csv,.xlsx"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileUpload(f);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          )}

          {stage === 2 && validation && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="rounded-2xl border border-stone-200 bg-white p-4">
                  <p className="text-[11px] font-semibold text-stone-500">Total Rows</p>
                  <p className="mt-1 text-2xl font-extrabold">{validation.totalRows}</p>
                </div>
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
                  <p className="text-[11px] font-semibold text-emerald-700">Valid Rows</p>
                  <p className="mt-1 text-2xl font-extrabold text-emerald-800">
                    {validation.validRows.length}
                  </p>
                </div>
                <div className="rounded-2xl border border-red-200 bg-red-50/50 p-4">
                  <p className="text-[11px] font-semibold text-red-700">Row Errors</p>
                  <p className="mt-1 text-2xl font-extrabold text-red-700">
                    {validation.errors.length}
                  </p>
                </div>
                <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
                  <p className="text-[11px] font-semibold text-amber-800">Warnings</p>
                  <p className="mt-1 text-2xl font-extrabold text-amber-800">
                    {validation.duplicateWarnings.length}
                  </p>
                </div>
              </div>

              {validation.errors.length > 0 && (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="flex items-center gap-2 text-xs font-bold text-red-800">
                      <AlertTriangle className="h-4 w-4" /> Validation Errors ({validation.errors.length})
                    </p>
                    <button
                      type="button"
                      onClick={handleDownloadErrors}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1 text-[11px] font-bold text-red-700 hover:bg-red-100"
                    >
                      <Download className="h-3 w-3" /> Download Error Report CSV
                    </button>
                  </div>
                  <ul className="mt-3 max-h-40 space-y-1 overflow-y-auto text-xs text-red-800">
                    {validation.errors.slice(0, 25).map((e, i) => (
                      <li key={i}>
                        <strong>Row {e.rowNumber}</strong> ({e.field}): {e.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {validation.validRows.length > 0 && (
                <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 px-5 py-3.5">
                    <h3 className="text-sm font-extrabold text-stone-900">
                      Preview Valid Rows ({validation.validRows.length})
                    </h3>
                    <div className="flex items-center gap-3">
                      <select
                        value={importMode}
                        onChange={(e) =>
                          setImportMode(e.target.value as "append" | "replace")
                        }
                        className="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold"
                      >
                        <option value="append">Append to existing menu</option>
                        <option value="replace">Replace all categories & items</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          setStage(1);
                          setValidation(null);
                        }}
                        className="rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-bold text-stone-700"
                      >
                        Start Over
                      </button>
                      <button
                        type="button"
                        disabled={committing}
                        onClick={handleCommitImport}
                        className="rounded-xl bg-brand-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-60"
                      >
                        {committing
                          ? "Importing..."
                          : `Import ${validation.validRows.length} Valid Rows`}
                      </button>
                    </div>
                  </div>
                  <div className="max-h-72 overflow-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 bg-stone-50 text-[11px] font-bold uppercase text-stone-500">
                        <tr>
                          <th className="px-4 py-2.5">Row</th>
                          <th className="px-4 py-2.5">Category</th>
                          <th className="px-4 py-2.5">Item</th>
                          <th className="px-4 py-2.5">Price</th>
                          <th className="px-4 py-2.5">Type</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {validation.validRows.slice(0, 50).map((r) => (
                          <tr key={r.rowNumber}>
                            <td className="px-4 py-2 text-stone-400">#{r.rowNumber}</td>
                            <td className="px-4 py-2 font-medium">{r.category}</td>
                            <td className="px-4 py-2 font-bold text-stone-900">{r.itemName}</td>
                            <td className="px-4 py-2 tabular-nums">
                              {formatPrice(r.pricePaise, currency)}
                            </td>
                            <td className="px-4 py-2">{r.isVeg ? "Veg" : "Non-Veg"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {stage === 3 && (
            <div className="rounded-3xl border border-emerald-200 bg-white p-10 text-center shadow-sm">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
              <h2 className="mt-3 text-lg font-extrabold text-stone-900">
                Import Successful
              </h2>
              <p className="mt-1 text-sm text-stone-600">{importedMsg}</p>
              <button
                type="button"
                onClick={() => {
                  setStage(1);
                  setValidation(null);
                }}
                className="mt-5 rounded-xl bg-stone-900 px-5 py-2 text-xs font-bold text-white"
              >
                Import Another File
              </button>
            </div>
          )}

          {/* Import Jobs History */}
          <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-stone-900">
              <History className="h-4 w-4 text-stone-400" /> Recent Import Jobs
            </h2>
            {jobs.length === 0 ? (
              <p className="py-4 text-xs text-stone-500">
                No import history recorded for this restaurant yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead className="border-b border-stone-200 text-[11px] font-bold uppercase text-stone-500">
                    <tr>
                      <th className="py-2 pr-4">File</th>
                      <th className="py-2 pr-4">Menu</th>
                      <th className="py-2 pr-4">Total</th>
                      <th className="py-2 pr-4">Valid</th>
                      <th className="py-2 pr-4">Errors</th>
                      <th className="py-2">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {jobs.map((j) => (
                      <tr key={j.id}>
                        <td className="py-2.5 pr-4 font-semibold text-stone-900">
                          {j.filename}
                        </td>
                        <td className="py-2.5 pr-4 text-stone-600">
                          {j.menu_name || "Menu"}
                        </td>
                        <td className="py-2.5 pr-4 tabular-nums">{j.total_rows}</td>
                        <td className="py-2.5 pr-4 tabular-nums text-emerald-700 font-semibold">
                          {j.valid_rows}
                        </td>
                        <td className="py-2.5 pr-4 tabular-nums text-red-600 font-semibold">
                          {j.error_rows}
                        </td>
                        <td className="py-2.5 text-stone-500">
                          {new Date(j.created_at).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </OwnerShell>
  );
}
