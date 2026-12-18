"use client";

import { useEffect, useMemo, useState } from "react";
import { ShoppingBag, Plus, Minus, X, CheckCircle2, AlertTriangle, ClipboardList } from "lucide-react";
import { PublicMenuRenderer } from "@/components/PublicMenuRenderer";
import { formatPrice } from "@/lib/currency";
import type { PublishedMenuItem, PublishedMenuSnapshot } from "@/types/menu";

interface CartEntry {
  item: PublishedMenuItem;
  quantity: number;
}

export function PublicMenuView({
  initialMenus,
  initialMenuId,
  tableLabel,
}: {
  initialMenus: PublishedMenuSnapshot[];
  initialMenuId: string;
  tableLabel?: string | null;
}) {
  const [selectedMenuId, setSelectedMenuId] = useState(initialMenuId);
  const activeMenu =
    initialMenus.find((m) => m.menuId === selectedMenuId) || initialMenus[0];

  const [cart, setCart] = useState<CartEntry[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Approach 1: Auto-detect table from URL/prop, confirm after clicking Place Order
  const [tableNumber, setTableNumber] = useState(tableLabel?.trim() || "");
  const [confirmingTable, setConfirmingTable] = useState(false);
  const [isEditingTable, setIsEditingTable] = useState(false);

  useEffect(() => {
    if (tableLabel?.trim()) {
      setTableNumber(tableLabel.trim());
      return;
    }
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const detected = params.get("table") || params.get("t");
      if (detected?.trim()) {
        setTableNumber(detected.trim());
      }
    }
  }, [tableLabel]);

  const [customerName, setCustomerName] = useState("");
  const [customerNotes, setCustomerNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placedOrderId, setPlacedOrderId] = useState<string | null>(null);
  const [placedOrderCode, setPlacedOrderCode] = useState<string | null>(null);
  const [myOrderIds, setMyOrderIds] = useState<string[]>([]);
  const [isMyOrdersOpen, setIsMyOrdersOpen] = useState(false);
  const [myOrders, setMyOrders] = useState<Array<{
    id: string;
    order_code?: string | null;
    table_number: string;
    customer_name?: string | null;
    status: string;
    total_amount: number;
    created_at: string;
    items: Array<{ id: string; item_name: string; quantity: number; unit_price: number }>;
  }>>([]);

  const storageKey = `qrmenu_orders_${activeMenu.restaurantId}`;

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
      if (Array.isArray(saved)) {
        setMyOrderIds(saved);
      }
    } catch {
      // ignore invalid storage
    }
  }, [storageKey]);

  async function loadMyOrders(idsToFetch: string[]) {
    if (idsToFetch.length === 0) {
      setMyOrders([]);
      return;
    }
    try {
      const res = await fetch(`/api/orders/track?ids=${encodeURIComponent(idsToFetch.join(","))}`);
      if (res.ok) {
        const data = await res.json();
        setMyOrders(data.orders || []);
      }
    } catch {
      // ignore network error
    }
  }

  const totalCount = useMemo(
    () => cart.reduce((sum, entry) => sum + entry.quantity, 0),
    [cart]
  );

  const totalAmount = useMemo(
    () => cart.reduce((sum, entry) => sum + entry.item.price * entry.quantity, 0),
    [cart]
  );

  const cartQuantities = useMemo(() => {
    const map: Record<string, number> = {};
    for (const entry of cart) {
      map[entry.item.id] = entry.quantity;
    }
    return map;
  }, [cart]);

  function handleAddToCart(item: PublishedMenuItem) {
    setPlacedOrderId(null);
    setCart((prev) => {
      const existing = prev.find((e) => e.item.id === item.id);
      if (existing) {
        return prev.map((e) =>
          e.item.id === item.id ? { ...e, quantity: e.quantity + 1 } : e
        );
      }
      return [...prev, { item, quantity: 1 }];
    });
  }

  function updateQuantity(itemId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((e) =>
          e.item.id === itemId ? { ...e, quantity: e.quantity + delta } : e
        )
        .filter((e) => e.quantity > 0)
    );
  }

  async function handleConfirmAndSubmit() {
    setError(null);
    const trimmedTable = tableNumber.trim();
    if (!trimmedTable) {
      setError("Please enter your table number before placing the order.");
      setIsEditingTable(true);
      return;
    }

    const trimmedName = customerName.trim();
    if (!trimmedName) {
      setError("Please enter your name before placing the order.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: activeMenu.restaurantId,
          menuId: activeMenu.menuId,
          tableNumber: trimmedTable,
          customerName: trimmedName,
          tableConfirmed: true,
          customerNotes: customerNotes.trim() || null,
          items: cart.map((entry) => ({
            itemId: entry.item.id,
            quantity: entry.quantity,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to place order");
        return;
      }

      const newOrderId = data.order?.id || "confirmed";
      setPlacedOrderId(newOrderId);
      setPlacedOrderCode(data.order?.order_code || newOrderId);
      if (data.order?.id) {
        const updatedIds = [data.order.id, ...myOrderIds.filter((id) => id !== data.order.id)].slice(0, 20);
        setMyOrderIds(updatedIds);
        if (typeof window !== "undefined") {
          localStorage.setItem(storageKey, JSON.stringify(updatedIds));
        }
      }
      setConfirmingTable(false);
      setCart([]);
      setCustomerNotes("");
    } catch {
      setError("Network error while placing order. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <PublicMenuRenderer
        snapshot={activeMenu}
        allMenus={initialMenus.map((m) => ({
          menuId: m.menuId,
          menuName: m.menuName,
        }))}
        onSelectMenu={setSelectedMenuId}
        tableLabel={tableNumber || tableLabel}
        onAddToCart={handleAddToCart}
        cartQuantities={cartQuantities}
        onUpdateQuantity={updateQuantity}
      />

      {/* Floating My Orders Button */}
      {myOrderIds.length > 0 && (
        <div className="fixed right-4 top-4 z-40">
          <button
            type="button"
            onClick={() => {
              setIsMyOrdersOpen(true);
              loadMyOrders(myOrderIds);
            }}
            className="inline-flex items-center gap-2 rounded-full bg-stone-900 px-4 py-2 text-xs font-semibold text-white shadow-lg"
          >
            <ClipboardList className="h-4 w-4" />
            My Orders ({myOrderIds.length})
          </button>
        </div>
      )}

      {/* My Orders Modal */}
      {isMyOrdersOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4">
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 text-stone-900 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-stone-200 pb-4">
              <h2 className="text-lg font-bold">My Orders</h2>
              <button
                type="button"
                onClick={() => setIsMyOrdersOpen(false)}
                className="rounded-full p-1.5 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-4">
              {myOrders.length === 0 ? (
                <p className="py-6 text-center text-sm text-stone-500">Loading your orders...</p>
              ) : (
                myOrders.map((ord) => {
                  const itemCount = ord.items.reduce(
                    (sum, it) => sum + it.quantity,
                    0
                  );
                  const displayOrderId =
                    ord.order_code || ord.id.slice(0, 8).toUpperCase();
                  return (
                    <div key={ord.id} className="rounded-2xl border border-stone-200 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-lg bg-stone-900 px-2.5 py-1 font-mono text-xs font-bold text-white">
                            #{displayOrderId}
                          </span>
                          <span className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-bold">
                            Table {ord.table_number}
                          </span>
                          <span className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-600">
                            {itemCount} {itemCount === 1 ? "item" : "items"}
                          </span>
                        </div>
                        <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold uppercase text-amber-900">
                          {ord.status}
                        </span>
                      </div>
                      {ord.customer_name && (
                        <p className="mt-2 text-xs font-medium text-stone-600">
                          Customer: <strong className="text-stone-900">{ord.customer_name}</strong>
                        </p>
                      )}
                      <ul className="mt-3 space-y-1 text-sm">
                        {ord.items.map((it) => (
                          <li key={it.id} className="flex justify-between">
                            <span><strong>{it.quantity}x</strong> {it.item_name}</span>
                            <span className="tabular-nums text-stone-600">
                              {formatPrice(it.unit_price * it.quantity, activeMenu.currency)}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-3 flex justify-between border-t border-stone-100 pt-2 text-sm font-bold">
                        <span>Total</span>
                        <span className="tabular-nums">{formatPrice(ord.total_amount, activeMenu.currency)}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Floating Cart Bar */}
      {totalCount > 0 && (
        <div className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-2rem)] max-w-md -translate-x-1/2">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="flex w-full items-center justify-between rounded-2xl bg-stone-900 px-5 py-3.5 text-white shadow-xl transition-transform active:scale-[0.99]"
          >
            <div className="flex items-center gap-3">
              <ShoppingBag className="h-5 w-5" />
              <span className="font-semibold">
                {totalCount} {totalCount === 1 ? "item" : "items"}
              </span>
              {tableNumber && (
                <span className="rounded-md bg-white/15 px-2 py-0.5 text-xs">
                  Table {tableNumber}
                </span>
              )}
            </div>
            <span className="font-bold tabular-nums">
              {formatPrice(totalAmount, activeMenu.currency)} · View Cart
            </span>
          </button>
        </div>
      )}

      {/* Cart & Table Confirmation Modal */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 text-stone-900 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-stone-200 pb-4">
              <h2 className="text-lg font-bold">Your Order</h2>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="rounded-full p-1.5 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {placedOrderId ? (
              <div className="py-8 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
                <h3 className="mt-3 text-lg font-bold">Order Placed!</h3>
                <p className="mt-1 text-sm text-stone-600">
                  Your order{customerName.trim() ? ` for ${customerName.trim()}` : ""} at{" "}
                  <strong>Table {tableNumber}</strong> has been sent to the kitchen.
                </p>
                <div className="mt-3 inline-block rounded-xl bg-stone-100 px-3.5 py-1.5 font-mono text-xs font-bold text-stone-800">
                  Order ID: {placedOrderCode || placedOrderId}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPlacedOrderId(null);
                    setPlacedOrderCode(null);
                    setIsCartOpen(false);
                  }}
                  className="mt-6 w-full rounded-xl bg-stone-900 py-3 text-sm font-semibold text-white"
                >
                  Back to Menu
                </button>
              </div>
            ) : confirmingTable ? (
              <div className="mt-4">
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-center">
                  <AlertTriangle className="mx-auto h-8 w-8 text-amber-600" />
                  <h3 className="mt-2 text-base font-bold text-amber-950">
                    {tableNumber
                      ? `Confirm you are at Table ${tableNumber}`
                      : "Enter your Table Number"}
                  </h3>
                  <p className="mt-1 text-xs text-amber-800">
                    Please verify your table number and enter your name so staff can recognize your order.
                  </p>

                  {isEditingTable || !tableNumber ? (
                    <div className="mt-4">
                      <input
                        type="text"
                        value={tableNumber}
                        onChange={(e) => setTableNumber(e.target.value)}
                        placeholder="Enter table number (e.g. 4)"
                        className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2.5 text-center text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsEditingTable(true)}
                      className="mt-3 text-xs font-semibold text-amber-800 underline"
                    >
                      Not Table {tableNumber}? Change Table
                    </button>
                  )}
                </div>

                <div className="mt-4">
                  <label className="block text-xs font-bold text-stone-700">
                    Your Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Enter your name (e.g. Alex)"
                    maxLength={80}
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:border-stone-900 focus:outline-none"
                  />
                </div>

                {error && (
                  <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                    {error}
                  </p>
                )}

                <div className="mt-5 flex gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmingTable(false);
                      setError(null);
                    }}
                    className="flex-1 rounded-xl border border-stone-200 py-3 text-sm font-semibold text-stone-700"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleConfirmAndSubmit}
                    className="flex-[2] rounded-xl bg-stone-900 py-3 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {submitting ? "Placing Order..." : "Confirm & Place Order"}
                  </button>
                </div>
              </div>
            ) : (
              <>
                {tableNumber && (
                  <div className="mt-3 flex items-center justify-between rounded-xl bg-stone-100 px-3.5 py-2 text-xs font-medium text-stone-700">
                    <span>Detected Table: <strong>Table {tableNumber}</strong></span>
                  </div>
                )}

                {/* Cart Items */}
                <div className="mt-4 divide-y divide-stone-100">
                  {cart.map((entry) => (
                    <div
                      key={entry.item.id}
                      className="flex items-center justify-between py-3"
                    >
                      <div>
                        <p className="text-sm font-semibold">{entry.item.name}</p>
                        <p className="text-xs text-stone-500">
                          {formatPrice(entry.item.price, activeMenu.currency)} each
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateQuantity(entry.item.id, -1)}
                          className="rounded-lg border border-stone-200 p-1.5 hover:bg-stone-100"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-6 text-center text-sm font-semibold tabular-nums">
                          {entry.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(entry.item.id, 1)}
                          className="rounded-lg border border-stone-200 p-1.5 hover:bg-stone-100"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Notes */}
                <div className="mt-4">
                  <textarea
                    value={customerNotes}
                    onChange={(e) => setCustomerNotes(e.target.value)}
                    placeholder="Any special instructions? (e.g. less spicy, no onions)"
                    rows={2}
                    className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>

                {error && (
                  <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                    {error}
                  </p>
                )}

                <div className="mt-5 flex items-center justify-between border-t border-stone-200 pt-4">
                  <div>
                    <p className="text-xs text-stone-500">Total</p>
                    <p className="text-lg font-bold tabular-nums">
                      {formatPrice(totalAmount, activeMenu.currency)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={cart.length === 0}
                    onClick={() => {
                      setError(null);
                      setIsEditingTable(!tableNumber);
                      setConfirmingTable(true);
                    }}
                    className="rounded-xl bg-stone-900 px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    Place Order
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
