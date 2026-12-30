"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Download,
  ExternalLink,
  Lock,
  Power,
  QrCode,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { useOwner } from "@/components/owner/OwnerContext";
import {
  ConfirmDialog,
  EmptyState,
  LoadingSkeleton,
  PageHeader,
  RestaurantContextRequired,
} from "@/components/owner/ui";
import type { MenuRecord, QRCodeRecord } from "@/types/menu";

export default function QrCodesPage() {
  const { selectedRestaurant, selectedRestaurantId, notify, notifyError } = useOwner();
  const [menus, setMenus] = useState<MenuRecord[]>([]);
  const [qrCodes, setQrCodes] = useState<QRCodeRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const [menuId, setMenuId] = useState("");
  const [tableInput, setTableInput] = useState("");
  const [useShortCode, setUseShortCode] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<QRCodeRecord | null>(null);

  const loadData = useCallback(async () => {
    if (!selectedRestaurantId) {
      setMenus([]);
      setQrCodes([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/restaurants/${selectedRestaurantId}`);
      if (res.ok) {
        const data = await res.json();
        const mList: MenuRecord[] = data.menus || [];
        setMenus(mList);
        setQrCodes(data.qrCodes || []);
        const published = mList.find((m) => m.status === "published");
        setMenuId((prev) =>
          prev && mList.some((m) => m.id === prev && m.status === "published")
            ? prev
            : published?.id || ""
        );
      }
    } finally {
      setLoading(false);
    }
  }, [selectedRestaurantId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const publishedMenus = menus.filter((m) => m.status === "published");

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!menuId) return;
    setGenerating(true);
    try {
      const labels = tableInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch(`/api/menus/${menuId}/qr`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableLabels: labels.length > 0 ? labels : undefined,
          useShortCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notifyError(data.error || "Failed to generate QR code.");
      } else {
        setTableInput("");
        notify(`Generated ${data.qrCodes.length} QR code(s).`);
        await loadData();
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleActive = async (qr: QRCodeRecord) => {
    setBusyId(qr.id);
    const active = qr.is_active !== 0 && qr.is_active !== false;
    try {
      const res = await fetch(`/api/qr/${qr.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !active }),
      });
      if (res.ok) {
        notify(active ? "QR code deactivated." : "QR code activated.");
        await loadData();
      } else {
        notifyError("Failed to update QR status.");
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleRegenerate = async (qr: QRCodeRecord) => {
    setBusyId(qr.id);
    try {
      const res = await fetch(`/api/qr/${qr.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ regenerate: true }),
      });
      if (res.ok) {
        notify("QR assets regenerated (URL unchanged).");
        await loadData();
      } else {
        notifyError("Failed to regenerate QR code.");
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      const res = await fetch(`/api/qr/${deleteTarget.id}`, { method: "DELETE" });
      if (res.ok) {
        notify("QR code deleted.");
        setDeleteTarget(null);
        await loadData();
      } else {
        notifyError("Failed to delete QR code.");
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <OwnerShell
      breadcrumb={[
        { label: "QR & Table Management" },
        { label: "QR Codes" },
      ]}
    >
      <PageHeader
        title="QR Codes"
        subtitle="Generate, preview, download, regenerate, and manage permanent QR codes for your tables."
        actions={
          <Link
            href="/dashboard/qr-bulk"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
          >
            <Download className="h-3.5 w-3.5" /> Bulk QR Download
          </Link>
        }
      />

      {!selectedRestaurantId ? (
        <RestaurantContextRequired featureName="QR Codes" />
      ) : loading ? (
        <LoadingSkeleton rows={4} />
      ) : selectedRestaurant?.status !== "approved" || publishedMenus.length === 0 ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
          <div className="flex items-center gap-2 font-bold">
            <Lock className="h-4 w-4" /> QR Generation Locked
          </div>
          <p className="mt-1 text-xs">
            QR codes can be generated only when your restaurant is{" "}
            <strong>approved</strong> and has at least one{" "}
            <strong>published</strong> menu.
          </p>
          <Link
            href="/dashboard/menus"
            className="mt-4 inline-flex rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700"
          >
            Go to All Menus →
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Generator Form */}
          <form
            onSubmit={handleGenerate}
            className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm"
          >
            <h2 className="text-base font-extrabold text-stone-900">
              Generate QR Code
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              Leave table labels blank for a main restaurant QR, or enter
              comma-separated table labels (e.g. T1, T2, T3).
            </p>
            <div className="mt-4 grid gap-4 md:grid-cols-12">
              <div className="md:col-span-4">
                <label className="block text-xs font-bold text-stone-700">
                  Published Menu
                </label>
                <select
                  value={menuId}
                  onChange={(e) => setMenuId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
                >
                  {publishedMenus.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-5">
                <label className="block text-xs font-bold text-stone-700">
                  Table Labels (optional)
                </label>
                <input
                  value={tableInput}
                  onChange={(e) => setTableInput(e.target.value)}
                  placeholder="T1, T2, Patio-1"
                  className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div className="flex items-end md:col-span-3">
                <button
                  type="submit"
                  disabled={generating}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  <QrCode className="h-4 w-4" />
                  {generating ? "Generating..." : "Generate QR"}
                </button>
              </div>
            </div>
            <label className="mt-3 inline-flex items-center gap-2 text-xs text-stone-600">
              <input
                type="checkbox"
                checked={useShortCode}
                onChange={(e) => setUseShortCode(e.target.checked)}
              />
              Use short code URL (<code>/q/{selectedRestaurant.short_code}</code>)
            </label>
          </form>

          {/* QR Gallery */}
          {qrCodes.length === 0 ? (
            <EmptyState
              icon={<QrCode className="h-6 w-6" />}
              title="No QR codes generated yet"
              description="Use the form above to generate your first main menu or table QR code."
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {qrCodes.map((qr) => {
                const active = qr.is_active !== 0 && qr.is_active !== false;
                return (
                  <div
                    key={qr.id}
                    className={`rounded-2xl border bg-white p-5 shadow-sm transition ${
                      active ? "border-stone-200" : "border-stone-200 opacity-75"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-block rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-extrabold text-brand-700">
                          {qr.table_label ? `Table ${qr.table_label}` : "Main Menu QR"}
                        </span>
                        <p className="mt-1 text-[11px] text-stone-500">
                          {qr.menu_name || "Menu"} ·{" "}
                          <strong className="text-stone-800">
                            {qr.scan_count ?? 0} scans
                          </strong>
                        </p>
                      </div>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                          active
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-stone-200 bg-stone-100 text-stone-500"
                        }`}
                      >
                        {active ? "Active" : "Inactive"}
                      </span>
                    </div>

                    <div className="my-4 flex justify-center rounded-xl border border-stone-100 bg-stone-50 p-3">
                      <img
                        src={`/api/qr/${qr.id}/download?format=png`}
                        alt={`QR code for ${qr.table_label || "Main Menu"}`}
                        className="h-36 w-36 rounded-lg bg-white p-1"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-xl bg-stone-50 px-3 py-1.5 text-[11px]">
                      <span className="truncate font-mono text-stone-600">
                        {qr.url}
                      </span>
                      <Link
                        href={qr.url}
                        target="_blank"
                        className="shrink-0 font-bold text-brand-600 hover:underline inline-flex items-center gap-0.5"
                      >
                        Test <ExternalLink className="h-3 w-3" />
                      </Link>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] font-bold">
                      <a
                        href={`/api/qr/${qr.id}/download?format=png`}
                        className="flex items-center justify-center gap-1 rounded-xl border border-stone-200 py-1.5 hover:bg-stone-50"
                      >
                        <Download className="h-3 w-3" /> PNG
                      </a>
                      <a
                        href={`/api/qr/${qr.id}/download?format=svg`}
                        className="flex items-center justify-center gap-1 rounded-xl border border-stone-200 py-1.5 hover:bg-stone-50"
                      >
                        <Download className="h-3 w-3" /> SVG
                      </a>
                      <a
                        href={`/api/qr/${qr.id}/download?format=pdf-tent`}
                        className="flex items-center justify-center gap-1 rounded-xl bg-stone-900 py-1.5 text-white hover:bg-stone-800"
                      >
                        <Download className="h-3 w-3" /> Tent PDF
                      </a>
                      <a
                        href={`/api/qr/${qr.id}/download?format=pdf-a4`}
                        className="flex items-center justify-center gap-1 rounded-xl bg-brand-600 py-1.5 text-white hover:bg-brand-700"
                      >
                        <Download className="h-3 w-3" /> A4 PDF
                      </a>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-stone-100 pt-3">
                      <button
                        type="button"
                        disabled={busyId === qr.id}
                        onClick={() => handleRegenerate(qr)}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-50"
                      >
                        <RefreshCw className="h-3 w-3" /> Regenerate
                      </button>
                      <button
                        type="button"
                        disabled={busyId === qr.id}
                        onClick={() => handleToggleActive(qr)}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-50"
                      >
                        <Power className="h-3 w-3" />{" "}
                        {active ? "Deactivate" : "Activate"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(qr)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                        title="Delete QR"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete QR Code?"
        message={`Permanently delete ${
          deleteTarget?.table_label
            ? `Table ${deleteTarget.table_label} QR`
            : "Main Menu QR"
        }? Printed copies pointing to this QR will stop being tracked here.`}
        confirmLabel="Delete QR"
        destructive
        loading={busyId === deleteTarget?.id}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </OwnerShell>
  );
}
