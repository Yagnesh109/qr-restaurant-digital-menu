"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Check,
  Clock,
  Edit3,
  RefreshCw,
  Search,
  User,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  X,
  Ban,
} from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { useOwner } from "@/components/owner/OwnerContext";
import { ConfirmDialog, EmptyState, PageHeader } from "@/components/owner/ui";
import { formatPrice } from "@/lib/currency";
import type { OrderRecord, OrderStatus } from "@/types/menu";

const STATUS_OPTIONS: OrderStatus[] = [
  "pending",
  "preparing",
  "ready",
  "served",
  "cancelled",
];

const ORDER_STATUS_META: Record<
  OrderStatus,
  {
    label: string;
    badgeClass: string;
    buttonClass?: string;
    nextStatus?: OrderStatus;
    nextLabel?: string;
  }
> = {
  pending: {
    label: "Pending",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
    buttonClass: "bg-amber-500 text-white hover:bg-amber-600",
    nextStatus: "preparing",
    nextLabel: "Start Preparing",
  },
  preparing: {
    label: "Preparing",
    badgeClass: "bg-sky-100 text-sky-800 border-sky-200",
    buttonClass: "bg-sky-600 text-white hover:bg-sky-700",
    nextStatus: "ready",
    nextLabel: "Mark Ready",
  },
  ready: {
    label: "Ready",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
    buttonClass: "bg-emerald-600 text-white hover:bg-emerald-700",
    nextStatus: "served",
    nextLabel: "Mark Served",
  },
  served: {
    label: "Served",
    badgeClass: "bg-stone-100 text-stone-700 border-stone-200",
  },
  cancelled: {
    label: "Cancelled",
    badgeClass: "bg-red-100 text-red-800 border-red-200",
  },
};

function playChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 660;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
  } catch {
    // Ignore browser audio restriction
  }
}

function OrdersDashboardContent() {
  const searchParams = useSearchParams();
  const queryRestId = searchParams.get("restaurantId");
  const { selectedRestaurantId, selectedRestaurant, notify, notifyError } = useOwner();
  const effectiveRestaurantId = queryRestId || selectedRestaurantId;

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | OrderStatus>("all");
  const [search, setSearch] = useState("");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(false);

  const [editingTableId, setEditingTableId] = useState<string | null>(null);
  const [tableDraft, setTableDraft] = useState("");
  const [cancelTarget, setCancelTarget] = useState<OrderRecord | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const prevCountRef = useRef<number | null>(null);

  const fetchOrders = useCallback(
    async (manual = false) => {
      if (manual) setRefreshing(true);
      try {
        const url = effectiveRestaurantId
          ? `/api/orders?scope=live&restaurantId=${encodeURIComponent(effectiveRestaurantId)}`
          : "/api/orders?scope=live";
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          const list: OrderRecord[] = data.orders || [];
          const pendingCount = list.filter((o) => o.status === "pending").length;
          if (
            soundEnabled &&
            prevCountRef.current !== null &&
            pendingCount > prevCountRef.current
          ) {
            playChime();
          }
          prevCountRef.current = pendingCount;
          setOrders(list);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [effectiveRestaurantId, soundEnabled]
  );

  useEffect(() => {
    fetchOrders();
    if (!autoRefresh) return;
    const timer = setInterval(() => fetchOrders(false), 10000);
    return () => clearInterval(timer);
  }, [fetchOrders, autoRefresh]);

  const updateOrder = async (
    orderId: string,
    payload: { status?: OrderStatus; tableNumber?: string; cancelReason?: string }
  ) => {
    setUpdatingId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        notifyError(data.error || "Could not update order.");
      } else {
        notify(
          payload.status
            ? `Order updated to ${payload.status}.`
            : "Table updated."
        );
        await fetchOrders();
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const counts = useMemo(() => {
    const map: Record<"all" | OrderStatus, number> = {
      all: orders.length,
      pending: 0,
      preparing: 0,
      ready: 0,
      served: 0,
      cancelled: 0,
    };
    for (const o of orders) {
      if (o.status in map) map[o.status] += 1;
    }
    return map;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (
        q &&
        !`${o.order_code || ""} ${o.id} ${o.table_number} ${o.customer_name || ""} ${o.restaurant_name}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [orders, statusFilter, search]);

  return (
    <OwnerShell
      breadcrumb={[{ label: "Order Management" }, { label: "Live Orders" }]}
    >
      <PageHeader
        title="Live Orders"
        subtitle={
          effectiveRestaurantId && selectedRestaurant
            ? `Active order queue for ${selectedRestaurant.name}.`
            : "Real-time incoming orders across your restaurants."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              title="Toggle new-order chime"
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold ${
                soundEnabled
                  ? "border-brand-300 bg-brand-50 text-brand-700"
                  : "border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              Chime
            </button>
            <button
              type="button"
              onClick={() => setAutoRefresh((v) => !v)}
              className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                autoRefresh
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-stone-200 bg-white text-stone-600"
              }`}
            >
              {autoRefresh ? "Auto-Refresh: On" : "Auto-Refresh: Off"}
            </button>
            <Link
              href="/dashboard/order-history"
              className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
            >
              History
            </Link>
            <button
              type="button"
              onClick={() => fetchOrders(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-stone-800 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          </div>
        }
      />

      {/* Search + Status Tabs */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", ...STATUS_OPTIONS] as const).map((st) => {
            const active = statusFilter === st;
            const label = st === "all" ? "All" : ORDER_STATUS_META[st].label;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? "bg-stone-900 text-white"
                    : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                }`}
              >
                {label}
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    active ? "bg-white/20 text-white" : "bg-white text-stone-600"
                  }`}
                >
                  {counts[st]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative min-w-[210px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Order ID, table, customer..."
            className="w-full rounded-xl border border-stone-200 bg-stone-50 py-1.5 pl-8 pr-3 text-xs outline-none focus:border-brand-500 focus:bg-white"
          />
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-stone-500">
          Loading live orders...
        </div>
      ) : filteredOrders.length === 0 ? (
        <EmptyState
          icon={<UtensilsCrossed className="h-6 w-6" />}
          title={orders.length === 0 ? "No live orders yet" : "No matching orders"}
          description={
            orders.length === 0
              ? "Orders placed from your QR menus will appear here automatically."
              : "Try clearing the search query or selecting another status tab."
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredOrders.map((order) => {
            const meta = ORDER_STATUS_META[order.status];
            const isUpdating = updatingId === order.id;
            const canCancel =
              order.status !== "served" && order.status !== "cancelled";

            return (
              <div
                key={order.id}
                className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
              >
                <div>
                  {/* Top: Table & Status */}
                  <div className="flex items-start justify-between gap-2">
                    {editingTableId === order.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          value={tableDraft}
                          onChange={(e) => setTableDraft(e.target.value)}
                          className="w-20 rounded-lg border border-stone-300 px-2 py-1 text-xs font-bold"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            if (tableDraft.trim()) {
                              await updateOrder(order.id, {
                                tableNumber: tableDraft.trim(),
                              });
                            }
                            setEditingTableId(null);
                          }}
                          className="rounded-lg bg-emerald-600 p-1 text-white"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingTableId(null)}
                          className="rounded-lg border border-stone-200 p-1 text-stone-500"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-xl bg-stone-900 px-2.5 py-1 text-xs font-extrabold text-white">
                          Table {order.table_number}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTableId(order.id);
                            setTableDraft(order.table_number);
                          }}
                          className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                          title="Reassign table"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                  </div>

                  {/* Order ID, Customer & Time */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-stone-500">
                    <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono font-bold text-stone-700">
                      #{order.order_code || order.id.slice(0, 8).toUpperCase()}
                    </span>
                    {order.customer_name && (
                      <span className="inline-flex items-center gap-1 font-semibold text-stone-800">
                        <User className="h-3 w-3 text-brand-600" />
                        {order.customer_name}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(order.created_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>

                  {/* Items */}
                  <ul className="mt-4 space-y-2 border-t border-stone-100 pt-3 text-xs">
                    {order.items.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <span className="text-stone-900">
                            <strong className="font-extrabold text-brand-600">
                              {item.quantity}×
                            </strong>{" "}
                            {item.item_name}
                          </span>
                          {item.notes && (
                            <p className="text-[11px] text-stone-500">
                              {item.notes}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 font-semibold tabular-nums text-stone-700">
                          {formatPrice(
                            item.unit_price * item.quantity,
                            order.currency || "INR"
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {order.customer_notes && (
                    <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                      <strong>Note:</strong> {order.customer_notes}
                    </div>
                  )}
                  {order.cancel_reason && order.status === "cancelled" && (
                    <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-800">
                      <strong>Cancelled:</strong> {order.cancel_reason}
                    </div>
                  )}
                </div>

                {/* Footer: Total + Next Action */}
                <div className="mt-4 border-t border-stone-100 pt-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-stone-500">Total</span>
                    <span className="text-base font-extrabold tabular-nums text-stone-900">
                      {formatPrice(order.total_amount, order.currency || "INR")}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    {meta.nextStatus && meta.nextLabel && (
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() =>
                          updateOrder(order.id, { status: meta.nextStatus })
                        }
                        className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold transition disabled:opacity-60 ${
                          meta.buttonClass || "bg-brand-600 text-white"
                        }`}
                      >
                        {meta.nextLabel}
                      </button>
                    )}
                    {canCancel && (
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() => {
                          setCancelTarget(order);
                          setCancelReason("");
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-red-200 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-60"
                      >
                        <Ban className="h-3.5 w-3.5" /> Cancel
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title={`Cancel Order #${
          cancelTarget?.order_code || cancelTarget?.id.slice(0, 8).toUpperCase()
        }?`}
        message="Cancelled orders are excluded from recorded order totals and popular items analytics."
        confirmLabel="Cancel Order"
        destructive
        loading={updatingId === cancelTarget?.id}
        onConfirm={async () => {
          if (!cancelTarget) return;
          await updateOrder(cancelTarget.id, {
            status: "cancelled",
            cancelReason: cancelReason.trim() || undefined,
          });
          setCancelTarget(null);
        }}
        onCancel={() => setCancelTarget(null)}
      >
        <label className="block text-xs font-bold text-stone-700">
          Cancellation reason (optional)
        </label>
        <input
          value={cancelReason}
          onChange={(e) => setCancelReason(e.target.value)}
          placeholder="e.g. Guest changed mind, item out of stock"
          className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs outline-none focus:border-red-400"
        />
      </ConfirmDialog>
    </OwnerShell>
  );
}

export default function OrdersDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-stone-50 text-sm text-stone-500">
          Loading live orders...
        </div>
      }
    >
      <OrdersDashboardContent />
    </Suspense>
  );
}
