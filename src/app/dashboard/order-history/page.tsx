"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, History, Search, Clock } from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { useOwner } from "@/components/owner/OwnerContext";
import {
  DetailDrawer,
  EmptyState,
  LoadingSkeleton,
  PageHeader,
} from "@/components/owner/ui";
import { formatPrice } from "@/lib/currency";
import type { OrderRecord, OrderStatusHistoryEntry } from "@/types/menu";

const BADGE_CLASS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800 border-amber-200",
  preparing: "bg-sky-100 text-sky-800 border-sky-200",
  ready: "bg-emerald-100 text-emerald-800 border-emerald-200",
  served: "bg-stone-100 text-stone-700 border-stone-200",
  cancelled: "bg-red-100 text-red-800 border-red-200",
};

export default function OrderHistoryPage() {
  const { selectedRestaurantId, selectedRestaurant } = useOwner();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selected, setSelected] = useState<OrderRecord | null>(null);

  const buildQuery = useCallback(
    (extra?: Record<string, string>) => {
      const p = new URLSearchParams({ scope: "history" });
      if (selectedRestaurantId) p.set("restaurantId", selectedRestaurantId);
      if (status !== "all") p.set("status", status);
      if (search.trim()) p.set("search", search.trim());
      if (dateFrom) p.set("dateFrom", dateFrom);
      if (dateTo) p.set("dateTo", dateTo);
      if (extra) {
        Object.entries(extra).forEach(([k, v]) => p.set(k, v));
      }
      return p.toString();
    },
    [selectedRestaurantId, status, search, dateFrom, dateTo]
  );

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/orders?${buildQuery()}`);
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders || []);
      }
    } finally {
      setLoading(false);
    }
  }, [buildQuery]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const parseHistory = (o: OrderRecord): OrderStatusHistoryEntry[] => {
    if (o.status_history_json) {
      try {
        const arr = JSON.parse(o.status_history_json);
        if (Array.isArray(arr) && arr.length > 0) return arr;
      } catch {
        // fallback below
      }
    }
    return [
      { status: o.status, at: o.updated_at || o.created_at, reason: o.cancel_reason },
    ];
  };

  return (
    <OwnerShell
      breadcrumb={[{ label: "Order Management" }, { label: "Order History" }]}
    >
      <PageHeader
        title="Order History"
        subtitle={
          selectedRestaurant
            ? `Historical read-only order archive for ${selectedRestaurant.name}.`
            : "Search and review past orders across your restaurants."
        }
        actions={
          <a
            href={`/api/orders?${buildQuery({ format: "csv" })}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white hover:bg-stone-800"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </a>
        }
      />

      {/* Filter Bar */}
      <div className="mb-5 grid gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order ID, table, guest..."
            className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-brand-500 focus:bg-white"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="preparing">Preparing</option>
          <option value="ready">Ready</option>
          <option value="served">Served</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          aria-label="From date"
          className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          aria-label="To date"
          className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
        />
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<History className="h-6 w-6" />}
          title="No historical orders found"
          description="Adjust your filters or date range to inspect past orders."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-sm">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-stone-200 bg-stone-50 text-[11px] font-bold uppercase tracking-wider text-stone-500">
              <tr>
                <th className="px-4 py-3">Order ID</th>
                <th className="px-4 py-3">Restaurant</th>
                <th className="px-4 py-3">Table</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-stone-50/70">
                  <td className="px-4 py-3 font-mono font-bold text-stone-900">
                    #{o.order_code || o.id.slice(0, 8).toUpperCase()}
                  </td>
                  <td className="px-4 py-3 text-stone-700">{o.restaurant_name}</td>
                  <td className="px-4 py-3 font-semibold">Table {o.table_number}</td>
                  <td className="px-4 py-3 text-stone-600">
                    {o.items.reduce((s, i) => s + i.quantity, 0)} items
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold capitalize ${
                        BADGE_CLASS[o.status] || "bg-stone-100 text-stone-700"
                      }`}
                    >
                      {o.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-bold tabular-nums text-stone-900">
                    {formatPrice(o.total_amount, o.currency || "INR")}
                  </td>
                  <td className="px-4 py-3 text-stone-500">
                    {new Date(o.created_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setSelected(o)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1 text-[11px] font-bold text-stone-700 hover:bg-stone-100"
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <DetailDrawer
        open={Boolean(selected)}
        title={
          selected
            ? `Order #${selected.order_code || selected.id.slice(0, 8).toUpperCase()}`
            : ""
        }
        subtitle={
          selected
            ? `${selected.restaurant_name} · Table ${selected.table_number}`
            : ""
        }
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div className="space-y-5 text-xs">
            <div className="flex items-center justify-between rounded-xl bg-stone-50 p-3">
              <span className="font-semibold text-stone-500">Status</span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                  BADGE_CLASS[selected.status] || "bg-stone-100"
                }`}
              >
                {selected.status}
              </span>
            </div>

            {selected.customer_name && (
              <div>
                <p className="font-bold text-stone-500">Customer</p>
                <p className="mt-0.5 text-sm font-semibold text-stone-900">
                  {selected.customer_name}
                </p>
              </div>
            )}

            <div>
              <p className="mb-2 font-bold text-stone-500">Items Ordered</p>
              <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200">
                {selected.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between px-3 py-2.5"
                  >
                    <div>
                      <span className="font-bold text-brand-600">
                        {item.quantity}×
                      </span>{" "}
                      <span className="font-semibold text-stone-900">
                        {item.item_name}
                      </span>
                      {item.notes && (
                        <p className="text-[11px] text-stone-500">{item.notes}</p>
                      )}
                    </div>
                    <span className="font-bold tabular-nums">
                      {formatPrice(
                        item.unit_price * item.quantity,
                        selected.currency || "INR"
                      )}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex justify-between text-sm font-extrabold text-stone-900">
                <span>Recorded Total</span>
                <span className="tabular-nums">
                  {formatPrice(selected.total_amount, selected.currency || "INR")}
                </span>
              </div>
            </div>

            {selected.customer_notes && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
                <strong>Customer Note:</strong> {selected.customer_notes}
              </div>
            )}

            <div>
              <p className="mb-2 font-bold text-stone-500">Status Timeline</p>
              <div className="space-y-2 border-l-2 border-stone-200 pl-4">
                {parseHistory(selected).map((h, i) => (
                  <div key={i} className="relative">
                    <Clock className="h-3 w-3 inline mr-1 text-stone-400" />
                    <strong className="capitalize text-stone-900">
                      {h.status}
                    </strong>{" "}
                    <span className="text-stone-400">
                      · {new Date(h.at).toLocaleString()}
                    </span>
                    {h.reason && (
                      <p className="text-[11px] text-stone-600">{h.reason}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </DetailDrawer>
    </OwnerShell>
  );
}
