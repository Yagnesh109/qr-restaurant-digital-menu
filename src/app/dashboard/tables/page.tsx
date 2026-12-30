"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Grid2x2,
  Plus,
  Pencil,
  Trash2,
  QrCode,
  Flame,
  Users,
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
import { formatPrice } from "@/lib/currency";
import type {
  CurrencyCode,
  QRCodeRecord,
  RestaurantTableRecord,
} from "@/types/menu";

export default function ManageTablesPage() {
  const { selectedRestaurant, selectedRestaurantId, notify, notifyError } = useOwner();
  const [tables, setTables] = useState<RestaurantTableRecord[]>([]);
  const [qrCodes, setQrCodes] = useState<QRCodeRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const [label, setLabel] = useState("");
  const [capacity, setCapacity] = useState(4);
  const [zone, setZone] = useState("");
  const [qrCodeId, setQrCodeId] = useState("");
  const [creating, setCreating] = useState(false);

  const [editing, setEditing] = useState<RestaurantTableRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RestaurantTableRecord | null>(null);

  const loadData = useCallback(async () => {
    if (!selectedRestaurantId) {
      setTables([]);
      setQrCodes([]);
      return;
    }
    setLoading(true);
    try {
      const [tRes, rRes] = await Promise.all([
        fetch(`/api/restaurants/${selectedRestaurantId}/tables`),
        fetch(`/api/restaurants/${selectedRestaurantId}`),
      ]);
      if (tRes.ok) {
        const tData = await tRes.json();
        setTables(tData.tables || []);
      }
      if (rRes.ok) {
        const rData = await rRes.json();
        setQrCodes(rData.qrCodes || []);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedRestaurantId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetForm = () => {
    setLabel("");
    setCapacity(4);
    setZone("");
    setQrCodeId("");
    setEditing(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRestaurantId || !label.trim()) return;
    setCreating(true);
    try {
      const payload = {
        table_label: label.trim(),
        capacity: Number(capacity) || 4,
        zone: zone.trim() || null,
        qr_code_id: qrCodeId || null,
      };
      const res = editing
        ? await fetch(`/api/tables/${editing.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch(`/api/restaurants/${selectedRestaurantId}/tables`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
      const data = await res.json();
      if (!res.ok) {
        notifyError(data.error || "Could not save table.");
      } else {
        notify(editing ? "Table updated." : "Table added.");
        resetForm();
        await loadData();
      }
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (t: RestaurantTableRecord) => {
    setEditing(t);
    setLabel(t.table_label);
    setCapacity(t.capacity || 4);
    setZone(t.zone || "");
    setQrCodeId(t.qr_code_id || "");
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const res = await fetch(`/api/tables/${deleteTarget.id}`, { method: "DELETE" });
    if (res.ok) {
      notify("Table removed.");
      setDeleteTarget(null);
      await loadData();
    } else {
      notifyError("Failed to delete table.");
    }
  };

  const currency = (selectedRestaurant?.currency || "INR") as CurrencyCode;

  return (
    <OwnerShell
      breadcrumb={[
        { label: "QR & Table Management" },
        { label: "Manage Tables" },
      ]}
    >
      <PageHeader
        title="Manage Tables"
        subtitle="Create restaurant tables, assign QR codes, and monitor open table orders."
      />

      {!selectedRestaurantId ? (
        <RestaurantContextRequired featureName="Manage Tables" />
      ) : (
        <div className="space-y-6">
          {/* Add / Edit Table Form */}
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
          >
            <h2 className="text-sm font-extrabold text-stone-900">
              {editing ? `Edit Table "${editing.table_label}"` : "Add New Table"}
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <input
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Label (e.g. T1, A2)"
                className="rounded-xl border border-stone-200 px-3 py-2 text-xs outline-none focus:border-brand-500"
              />
              <input
                type="number"
                min={1}
                max={40}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                placeholder="Seats"
                className="rounded-xl border border-stone-200 px-3 py-2 text-xs outline-none focus:border-brand-500"
              />
              <input
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                placeholder="Zone (e.g. Indoor, Patio)"
                className="rounded-xl border border-stone-200 px-3 py-2 text-xs outline-none focus:border-brand-500"
              />
              <select
                value={qrCodeId}
                onChange={(e) => setQrCodeId(e.target.value)}
                className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs"
              >
                <option value="">Assign QR (optional)</option>
                {qrCodes.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.table_label ? `Table ${q.table_label}` : "Main Menu QR"}
                  </option>
                ))}
              </select>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={creating || !label.trim()}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-3 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {editing ? "Update" : "Add Table"}
                </button>
                {editing && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="rounded-xl border border-stone-200 px-3 py-2 text-xs font-bold text-stone-600"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          </form>

          {loading ? (
            <LoadingSkeleton rows={3} />
          ) : tables.length === 0 ? (
            <EmptyState
              icon={<Grid2x2 className="h-6 w-6" />}
              title="No tables configured yet"
              description="Add your dining tables above to prevent duplicates and link each table to its QR code."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {tables.map((t) => {
                const hasActive = (t.active_order_count || 0) > 0;
                return (
                  <div
                    key={t.id}
                    className={`rounded-2xl border bg-white p-5 shadow-sm transition ${
                      hasActive
                        ? "border-amber-300 bg-amber-50/30"
                        : "border-stone-200"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-base font-extrabold text-stone-900">
                          Table {t.table_label}
                        </p>
                        <p className="mt-0.5 flex items-center gap-2 text-[11px] text-stone-500">
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3 w-3" /> {t.capacity} seats
                          </span>
                          {t.zone && <span>· {t.zone}</span>}
                        </p>
                      </div>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                          hasActive
                            ? "border-amber-200 bg-amber-100 text-amber-800"
                            : "border-stone-200 bg-stone-100 text-stone-600"
                        }`}
                      >
                        {hasActive ? "Open Orders" : "No Open Order"}
                      </span>
                    </div>

                    <div className="mt-4 space-y-2 border-t border-stone-100 pt-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-stone-500">
                          <QrCode className="h-3.5 w-3.5" /> Assigned QR
                        </span>
                        <span className="font-semibold text-stone-800">
                          {t.qr_code_id ? "Linked" : "Not linked"}
                        </span>
                      </div>
                      {hasActive && (
                        <div className="flex items-center justify-between text-amber-800">
                          <span className="flex items-center gap-1 font-semibold">
                            <Flame className="h-3.5 w-3.5" /> {t.active_order_count}{" "}
                            active
                          </span>
                          <span className="font-bold tabular-nums">
                            {formatPrice(t.active_order_total || 0, currency)}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex justify-end gap-1.5 border-t border-stone-100 pt-3">
                      <button
                        type="button"
                        onClick={() => startEdit(t)}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-50"
                      >
                        <Pencil className="h-3 w-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(t)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3 w-3" /> Remove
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
        title="Remove Table?"
        message={`Remove Table "${deleteTarget?.table_label}" from your restaurant? Existing historical orders will not be deleted.`}
        confirmLabel="Remove Table"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </OwnerShell>
  );
}
