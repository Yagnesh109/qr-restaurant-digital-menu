"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { RefreshCw, ArrowLeft, Edit3, Check } from "lucide-react";
import { formatPrice } from "@/lib/currency";
import type { CurrencyCode } from "@/types/menu";

interface OrderItemRow {
  id: string;
  item_name: string;
  quantity: number;
  unit_price: number;
  notes: string | null;
}

interface OrderRow {
  id: string;
  restaurant_id: string;
  restaurant_name: string;
  currency: CurrencyCode;
  table_number: string;
  table_confirmed: number | boolean;
  status: "pending" | "preparing" | "ready" | "served" | "cancelled";
  total_amount: number;
  customer_notes: string | null;
  created_at: string;
  items: OrderItemRow[];
}

const STATUS_OPTIONS: OrderRow["status"][] = [
  "pending",
  "preparing",
  "ready",
  "served",
  "cancelled",
];

function OrdersDashboardContent() {
  const searchParams = useSearchParams();
  const restaurantId = searchParams.get("restaurantId");

  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingTableId, setEditingTableId] = useState<string | null>(null);
  const [tableDraft, setTableDraft] = useState("");

  const fetchOrders = useCallback(async () => {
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
    }
  }, [restaurantId]);

  useEffect(() => {
    fetchOrders();
    const timer = setInterval(fetchOrders, 10000);
    return () => clearInterval(timer);
  }, [fetchOrders]);

  async function updateOrder(
    orderId: string,
    payload: { status?: OrderRow["status"]; tableNumber?: string }
  ) {
    const res = await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      await fetchOrders();
    }
  }

  return (
    <div className="min-h-screen bg-stone-50 p-6 text-stone-900">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm font-medium hover:bg-stone-100"
            >
              <ArrowLeft className="h-4 w-4" />
              Dashboard
            </Link>
            <h1 className="text-2xl font-bold">Live Orders</h1>
          </div>

          <button
            type="button"
            onClick={fetchOrders}
            className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2 text-sm font-semibold text-white"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>

        {loading ? (
          <p className="mt-8 text-sm text-stone-500">Loading orders...</p>
        ) : orders.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
            No orders yet. Orders placed from your QR menus will appear here.
          </div>
        ) : (
          <div className="mt-6 grid gap-4">
            {orders.map((order) => (
              <div
                key={order.id}
                className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-3">
                  <div className="flex items-center gap-3">
                    {editingTableId === order.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={tableDraft}
                          onChange={(e) => setTableDraft(e.target.value)}
                          className="w-20 rounded-lg border border-stone-300 px-2 py-1 text-sm font-bold"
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
                          className="rounded-lg bg-emerald-600 p-1.5 text-white"
                          title="Save table"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg bg-stone-900 px-3 py-1 text-sm font-bold text-white">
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
                          <Edit3 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                    <span className="text-xs text-stone-500">
                      {order.restaurant_name} ·{" "}
                      {new Date(order.created_at).toLocaleTimeString()}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-bold tabular-nums">
                      {formatPrice(order.total_amount, order.currency || "INR")}
                    </span>
                    <select
                      value={order.status}
                      onChange={(e) =>
                        updateOrder(order.id, {
                          status: e.target.value as OrderRow["status"],
                        })
                      }
                      className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold uppercase"
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <ul className="mt-3 space-y-1 text-sm">
                  {order.items.map((item) => (
                    <li key={item.id} className="flex justify-between">
                      <span>
                        <strong>{item.quantity}x</strong> {item.item_name}
                      </span>
                      <span className="tabular-nums text-stone-600">
                        {formatPrice(
                          item.unit_price * item.quantity,
                          order.currency || "INR"
                        )}
                      </span>
                    </li>
                  ))}
                </ul>

                {order.customer_notes && (
                  <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    Note: {order.customer_notes}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function OrdersDashboardPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-stone-50 p-6 text-sm text-stone-500">Loading orders...</div>}>
      <OrdersDashboardContent />
    </Suspense>
  );
}
