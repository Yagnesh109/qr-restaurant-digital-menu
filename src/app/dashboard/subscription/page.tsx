"use client";

import { useEffect, useState } from "react";
import { CreditCard, Info, CheckCircle2, PauseCircle } from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { KpiCard, LoadingSkeleton, PageHeader } from "@/components/owner/ui";
import { StatusBadge } from "@/components/StatusBadge";

interface SubData {
  billingIntegrated: boolean;
  planLabel: string;
  totals: {
    restaurants: number;
    activeSubscriptions: number;
    pausedSubscriptions: number;
    menus: number;
    publishedMenus: number;
    items: number;
    qrCodes: number;
    orders: number;
    scans: number;
  };
  restaurants: Array<{
    id: string;
    name: string;
    slug: string;
    status: string;
    subscription_active: boolean;
    menu_count: number;
    item_count: number;
    qr_count: number;
  }>;
}

export default function SubscriptionPage() {
  const [data, setData] = useState<SubData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/owner/subscription")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  return (
    <OwnerShell
      breadcrumb={[{ label: "Account" }, { label: "Subscription & Plan" }]}
    >
      <PageHeader
        title="Subscription & Plan"
        subtitle="View your stored subscription status and real resource usage across your restaurants."
      />

      {loading || !data ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="space-y-6">
          <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-100 text-brand-700">
                  <CreditCard className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                    Current Account Status
                  </p>
                  <h2 className="text-lg font-extrabold text-stone-900">
                    {data.planLabel}
                  </h2>
                </div>
              </div>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-bold ${
                  data.totals.pausedSubscriptions === 0
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-amber-200 bg-amber-50 text-amber-800"
                }`}
              >
                {data.totals.activeSubscriptions} Active ·{" "}
                {data.totals.pausedSubscriptions} Paused
              </span>
            </div>

            {!data.billingIntegrated && (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                <p>
                  Online billing and automated plan checkout are not integrated
                  in this deployment. Subscription access per restaurant is
                  managed directly by MenuPulse platform administrators.
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiCard label="Restaurants" value={data.totals.restaurants} />
            <KpiCard
              label="Menus (Published)"
              value={`${data.totals.menus} (${data.totals.publishedMenus})`}
            />
            <KpiCard label="Total Menu Items" value={data.totals.items} />
            <KpiCard label="Generated QR Codes" value={data.totals.qrCodes} />
          </div>

          <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-sm">
            <div className="border-b border-stone-200 px-5 py-3.5">
              <h3 className="text-sm font-extrabold text-stone-900">
                Per-Restaurant Subscription Status
              </h3>
            </div>
            <table className="w-full min-w-[650px] text-left text-xs">
              <thead className="border-b border-stone-200 bg-stone-50 text-[11px] font-bold uppercase text-stone-500">
                <tr>
                  <th className="px-4 py-3">Restaurant</th>
                  <th className="px-4 py-3">Approval</th>
                  <th className="px-4 py-3">Subscription</th>
                  <th className="px-4 py-3">Menus</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">QR Codes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {data.restaurants.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-bold text-stone-900">{r.name}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-4 py-3">
                      {r.subscription_active ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" /> Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                          <PauseCircle className="h-3 w-3" /> Paused
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{r.menu_count}</td>
                    <td className="px-4 py-3 tabular-nums">{r.item_count}</td>
                    <td className="px-4 py-3 tabular-nums">{r.qr_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </OwnerShell>
  );
}
