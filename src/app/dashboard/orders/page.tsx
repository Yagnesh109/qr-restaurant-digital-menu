"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Clock,
  Edit3,
  RefreshCw,
  User,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { DashboardHeader } from "@/components/DashboardHeader";
import { formatPrice } from "@/lib/currency";
import { restaurantUrl } from "@/lib/url-mask";
import type { CurrencyCode } from "@/types/menu";

interface OrderItemRow {
  id: string;
  item_name: string;
  quantity: number;
  unit_price: number;
  notes: string | null;
}

type OrderStatus = "pending" | "preparing" | "ready" | "served" | "cancelled";

interface OrderRow {
  id: string;
  order_code?: string | null;
  restaurant_id: string;
  restaurant_name: string;
  currency: CurrencyCode;
  table_number: string;
  customer_name?: string | null;
  table_confirmed: number | boolean;
  status: OrderStatus;
  total_amount: number;
  customer_notes: string | null;
  created_at: string;
  items: OrderItemRow[];
}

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
    selectClass: string;
    nextStatus?: OrderStatus;
    nextLabel?: string;
  }
> = {
  pending: {
    label: "Pending",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
    buttonClass: "bg-amber-500 text-white hover:bg-amber-600",
    selectClass: "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100",
    nextStatus: "preparing",
    nextLabel: "Start Preparing",
  },
  preparing: {
    label: "Preparing",
    badgeClass: "bg-sky-100 text-sky-800 border-sky-200",
    buttonClass: "bg-sky-600 text-white hover:bg-sky-700",
    selectClass: "border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100",
    nextStatus: "ready",
    nextLabel: "Mark Ready",
  },
  ready: {
    label: "Ready",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
    buttonClass: "bg-emerald-600 text-white hover:bg-emerald-700",
    selectClass: "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100",
    nextStatus: "served",
    nextLabel: "Mark Served",
  },
  served: {
    label: "Served",
    badgeClass: "bg-stone-100 text-stone-700 border-stone-200",
    selectClass: "border-stone-200 bg-stone-100 text-stone-700 hover:bg-stone-200",
  },
  cancelled: {
    label: "Cancelled",
    badgeClass: "bg-red-100 text-red-800 border-red-200",
    selectClass: "border-red-200 bg-red-50 text-red-800 hover:bg-red-100",
  },
};

function OrdersDashboardContent() {
  const searchParams = useSearchParams();
  const restaurantId = searchParams.get("restaurantId");

  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | OrderStatus>("all");
  const [editingTableId, setEditingTableId] = useState<string | null>(null);
  const [tableDraft, setTableDraft] = useState("");

  const fetchOrders = useCallback(
    async (manual = false) => {
      if (manual) setRefreshing(true);
      try {
        const url = restaurantId
          ? `/api/orders?restaurantId=${encodeURIComponent(restaurantId)}`
          : "/api/orders";
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          setOrders(data.orders || []);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [restaurantId]
  );

  useEffect(() => {
    fetchOrders();
    const timer = setInterval(() => fetchOrders(false), 10000);
    return () => clearInterval(timer);
  }, [fetchOrders]);

  async function updateOrder(
    orderId: string,
    payload: { status?: OrderStatus; tableNumber?: string }
  ) {
    setUpdatingId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        await fetchOrders();
      }
    } finally {
      setUpdatingId(null);
    }
  }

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
    if (statusFilter === "all") return orders;
    return orders.filter((o) => o.status === statusFilter);
  }, [orders, statusFilter]);

  const restaurantName = restaurantId ? orders[0]?.restaurant_name : null;

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-50 text-sm text-stone-500">
        Loading live orders...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <DashboardHeader title="MenuPulse Owner" />

      <main className="w-full px-4 py-8 sm:px-6 lg:px-8">
        {/* Breadcrumb & Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav className="flex items-center gap-2 text-xs text-stone-500">
            <Link href="/dashboard" className="hover:text-stone-900">
              All restaurants
            </Link>
            {restaurantId && (
              <>
                <span>/</span>
                <Link href={restaurantUrl(restaurantId)} className="hover:text-stone-900">
                  {restaurantName || "Restaurant"}
                </Link>
              </>
            )}
            <span>/</span>
            <span className="font-semibold text-stone-900">Live Orders</span>
          </nav>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100"
            >
              <ArrowLeft className="h-4 w-4" />
              Dashboard
            </Link>
            <button
              type="button"
              onClick={() => fetchOrders(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white hover:bg-stone-800 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          </div>
        </div>

        {/* Status Filter Bar */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {(["all", ...STATUS_OPTIONS] as const).map((st) => {
            const active = statusFilter === st;
            const label =
              st === "all" ? "All Orders" : ORDER_STATUS_META[st].label;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? "bg-stone-900 text-white shadow-sm"
                    : "border border-stone-200 bg-white text-stone-700 hover:bg-stone-100"
                }`}
              >
                <span>{label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-stone-100 text-stone-600"
                  }`}
                >
                  {counts[st]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Orders Grid */}
        {filteredOrders.length === 0 ? (
          <div className="mt-6 rounded-3xl border-2 border-dashed border-stone-300 bg-white p-12 text-center">
            <UtensilsCrossed className="mx-auto h-10 w-10 text-stone-400" />
            <h2 className="mt-3 text-lg font-bold text-stone-900">
              {orders.length === 0
                ? "No orders yet"
                : `No ${ORDER_STATUS_META[statusFilter as OrderStatus]?.label.toLowerCase()} orders`}
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              {orders.length === 0
                ? "Orders placed from your QR menus will appear here automatically."
                : "Switch status filters above to view other orders."}
            </p>
          </div>
        ) : (
          <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredOrders.map((order) => {
              const meta = ORDER_STATUS_META[order.status];
              const isUpdating = updatingId === order.id;
              return (
                <div
                  key={order.id}
                  className="flex flex-col justify-between rounded-3xl border border-stone-200 bg-white p-6 shadow-sm"
                >
                  <div>
                    {/* Card Header: Table & Status */}
                    <div className="flex items-start justify-between gap-3">
                      {editingTableId === order.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={tableDraft}
                            onChange={(e) => setTableDraft(e.target.value)}
                            className="w-20 rounded-xl border border-stone-300 px-2.5 py-1 text-xs font-bold text-stone-900 focus:border-brand-500 focus:outline-none"
                            placeholder="Table"
                          />
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={async () => {
                              if (tableDraft.trim()) {
                                await updateOrder(order.id, {
                                  tableNumber: tableDraft.trim(),
                                });
                              }
                              setEditingTableId(null);
                            }}
                            className="rounded-xl bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                            title="Save table"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingTableId(null)}
                            className="rounded-xl border border-stone-200 p-1.5 text-stone-500 hover:bg-stone-100"
                            title="Cancel"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="rounded-xl bg-stone-900 px-3 py-1.5 text-xs font-extrabold text-white">
                            Table {order.table_number}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTableId(order.id);
                              setTableDraft(order.table_number);
                            }}
                            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                            title="Reassign table"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}

                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                    </div>

                    {/* Restaurant, Order ID, Customer Name & Time */}
                    <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500">
                      <span className="rounded-md bg-stone-100 px-2 py-0.5 font-mono text-[11px] font-bold text-stone-700">
                        #{order.order_code || order.id.slice(0, 8).toUpperCase()}
                      </span>
                      {order.customer_name && (
                        <span className="inline-flex items-center gap-1 font-semibold text-stone-900">
                          <User className="h-3.5 w-3.5 text-brand-600" />
                          {order.customer_name}
                        </span>
                      )}
                      <span>·</span>
                      <span className="truncate font-medium text-stone-700">
                        {order.restaurant_name}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 shrink-0">
                        <Clock className="h-3 w-3 text-stone-400" />
                        {new Date(order.created_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>

                    {/* Order Items */}
                    <ul className="mt-4 space-y-2 border-t border-stone-100 pt-4 text-sm">
                      {order.items.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <span className="text-stone-900">
                              <strong className="font-extrabold text-brand-600">
                                {item.quantity}×
                              </strong>{" "}
                              {item.item_name}
                            </span>
                            {item.notes && (
                              <p className="mt-0.5 text-xs text-stone-500">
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
                      <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
                        <strong>Customer Note:</strong> {order.customer_notes}
                      </div>
                    )}
                  </div>

                  {/* Card Footer: Total + Actions */}
                  <div className="mt-5 border-t border-stone-100 pt-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-stone-500">
                        Order Total
                      </span>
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
                          className={`inline-flex flex-1 items-center justify-center rounded-xl px-3.5 py-2 text-xs font-bold transition disabled:opacity-60 ${
                            meta.buttonClass || "bg-brand-600 text-white hover:bg-brand-700"
                          }`}
                        >
                          {meta.nextLabel}
                        </button>
                      )}
                      <select
                        value={order.status}
                        disabled={isUpdating}
                        onChange={(e) =>
                          updateOrder(order.id, {
                            status: e.target.value as OrderStatus,
                          })
                        }
                        aria-label="Order status"
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:opacity-60 ${
                          meta.selectClass
                        } ${meta.nextStatus ? "" : "w-full"}`}
                      >
                        {STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {ORDER_STATUS_META[st].label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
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
