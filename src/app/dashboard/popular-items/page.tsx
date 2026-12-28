"use client";

import { useEffect, useState } from "react";
import { Info, TrendingUp, UtensilsCrossed } from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { useOwner } from "@/components/owner/OwnerContext";
import {
  EmptyState,
  LoadingSkeleton,
  PageHeader,
  RestaurantContextRequired,
} from "@/components/owner/ui";
import { formatPrice } from "@/lib/currency";
import type { CurrencyCode } from "@/types/menu";

interface PopularItem {
  itemId: string | null;
  itemName: string;
  imageUrl: string | null;
  quantityOrdered: number;
  orderValueContribution: number;
}

export default function PopularItemsPage() {
  const { selectedRestaurantId, selectedRestaurant } = useOwner();
  const [days, setDays] = useState(30);
  const [items, setItems] = useState<PopularItem[]>([]);
  const [currency, setCurrency] = useState<CurrencyCode>("INR");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedRestaurantId) {
      setItems([]);
      return;
    }
    let active = true;
    setLoading(true);
    fetch(`/api/owner/analytics?restaurantId=${selectedRestaurantId}&days=${days}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) {
          setItems(d.popularItems || []);
          setCurrency(d.currency || "INR");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedRestaurantId, days]);

  const maxQty = items[0]?.quantityOrdered || 1;

  return (
    <OwnerShell
      breadcrumb={[{ label: "Analytics" }, { label: "Popular Items" }]}
    >
      <PageHeader
        title="Popular Items"
        subtitle={
          selectedRestaurant
            ? `Top ordered dishes for ${selectedRestaurant.name}.`
            : "Ranked menu items based on recorded order quantities."
        }
        actions={
          selectedRestaurantId ? (
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-bold"
            >
              <option value={7}>Last 7 Days</option>
              <option value={30}>Last 30 Days</option>
              <option value={90}>Last 90 Days</option>
            </select>
          ) : null
        }
      />

      {!selectedRestaurantId ? (
        <RestaurantContextRequired featureName="Popular Items" />
      ) : loading ? (
        <LoadingSkeleton rows={5} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<TrendingUp className="h-6 w-6" />}
          title="No ordered items in this period"
          description="Once guests place non-cancelled orders from your QR menu, your bestsellers will be ranked here."
        />
      ) : (
        <div className="space-y-5">
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <div className="divide-y divide-stone-100">
              {items.map((item, idx) => {
                const pct = Math.max(4, Math.round((item.quantityOrdered / maxQty) * 100));
                return (
                  <div
                    key={item.itemId || item.itemName}
                    className="flex flex-wrap items-center gap-4 py-3.5"
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                        idx < 3
                          ? "bg-brand-600 text-white"
                          : "bg-stone-100 text-stone-600"
                      }`}
                    >
                      {idx + 1}
                    </span>

                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.itemName}
                        className="h-11 w-11 shrink-0 rounded-xl border border-stone-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-400">
                        <UtensilsCrossed className="h-4 w-4" />
                      </div>
                    )}

                    <div className="min-w-[180px] flex-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <p className="font-bold text-stone-900">{item.itemName}</p>
                        <p className="shrink-0 font-bold tabular-nums text-stone-700">
                          {item.quantityOrdered} ordered
                        </p>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-stone-100">
                        <div
                          className="h-full rounded-full bg-brand-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="w-28 text-right text-xs">
                      <p className="font-extrabold tabular-nums text-stone-900">
                        {formatPrice(item.orderValueContribution, currency)}
                      </p>
                      <p className="text-[10px] text-stone-400">Order value</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-2xl border border-stone-200 bg-white px-4 py-3 text-xs text-stone-600">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" />
            <p>
              Rankings are calculated from non-cancelled orders only. Order-value
              contributions represent recorded item totals (quantity × unit price),
              not settled payment revenue.
            </p>
          </div>
        </div>
      )}
    </OwnerShell>
  );
}
