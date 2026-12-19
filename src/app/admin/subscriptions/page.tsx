"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CreditCard,
  BadgeCheck,
  Receipt,
  TrendingUp,
  Plus,
  Copy,
  Edit3,
  Power,
  Check,
  Download,
  IndianRupee,
  Clock,
  AlertCircle,
  XCircle,
  CheckCircle2,
  Store,
  BookOpen,
} from "lucide-react";
import {
  AdminStatusBadge,
  ChartCard,
  ConfirmDialog,
  DataTable,
  EmptyState,
  FilterBar,
  KpiCard,
  LoadingSkeleton,
  SearchInput,
  useToast,
  type DataTableColumn,
} from "@/components/admin/AdminUI";

type SubTab = "plans" | "subscriptions" | "payments" | "revenue";

interface PlanRow {
  id: string;
  name: string;
  monthly_price: number;
  yearly_price: number;
  restaurant_limit: number;
  menu_limit: number;
  features: string[];
  is_active: boolean;
  subscriber_count: number;
}

interface SubscriptionRow {
  id: string;
  restaurant_id: string;
  restaurant_name: string;
  owner_name: string;
  owner_email: string;
  plan_name: string;
  billing_cycle: string;
  start_date: string;
  renewal_date: string | null;
  amount: number | null;
  status: "active" | "trial" | "expired" | "past_due";
}

interface PaymentRow {
  id: string;
  transaction_id: string;
  restaurant_name: string;
  owner_name: string;
  amount: number;
  payment_method: string;
  payment_date: string;
  status: "success" | "failed" | "refunded";
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function downloadCsv(filename: string, rows: string[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function SubscriptionsPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<SubTab>("plans");
  const [loading, setLoading] = useState(true);

  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [hasBillingData, setHasBillingData] = useState(false);

  const [searchQ, setSearchQ] = useState("");
  const [dateRange, setDateRange] = useState<"30d" | "90d" | "12m">("30d");

  // Plan modal state
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<PlanRow | null>(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [planForm, setPlanForm] = useState({
    name: "",
    monthlyPrice: "0",
    yearlyPrice: "0",
    restaurantLimit: "1",
    menuLimit: "3",
    featuresText: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/subscriptions");
      if (res.ok) {
        const data = await res.json();
        setPlans(data.plans || []);
        setSubscriptions(data.subscriptions || []);
        setPayments(data.payments || []);
        setHasBillingData(Boolean(data.hasBillingData));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreatePlan = () => {
    setEditingPlan(null);
    setPlanForm({
      name: "",
      monthlyPrice: "499",
      yearlyPrice: "4990",
      restaurantLimit: "1",
      menuLimit: "5",
      featuresText: "1 Restaurant\n5 Digital Menus\nStandard QR Codes",
    });
    setPlanModalOpen(true);
  };

  const openEditPlan = (plan: PlanRow) => {
    setEditingPlan(plan);
    setPlanForm({
      name: plan.name,
      monthlyPrice: String(plan.monthly_price),
      yearlyPrice: String(plan.yearly_price),
      restaurantLimit: String(plan.restaurant_limit),
      menuLimit: String(plan.menu_limit),
      featuresText: plan.features.join("\n"),
    });
    setPlanModalOpen(true);
  };

  const handleSavePlan = async () => {
    if (planForm.name.trim().length < 2) {
      toast.warning("Invalid name", "Plan name must be at least 2 characters.");
      return;
    }
    setSavingPlan(true);
    try {
      const payload = {
        ...(editingPlan ? { id: editingPlan.id } : {}),
        name: planForm.name.trim(),
        monthlyPrice: Math.max(0, Number(planForm.monthlyPrice) || 0),
        yearlyPrice: Math.max(0, Number(planForm.yearlyPrice) || 0),
        restaurantLimit: Math.max(1, Number(planForm.restaurantLimit) || 1),
        menuLimit: Math.max(1, Number(planForm.menuLimit) || 1),
        features: planForm.featuresText
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
      };

      const res = await fetch("/api/admin/subscriptions", {
        method: editingPlan ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        toast.error("Failed to save plan");
        return;
      }
      toast.success(editingPlan ? "Plan updated" : "Plan created");
      setPlanModalOpen(false);
      await loadData();
    } finally {
      setSavingPlan(false);
    }
  };

  const handleDuplicatePlan = async (plan: PlanRow) => {
    const res = await fetch("/api/admin/subscriptions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: `${plan.name} Copy`,
        monthlyPrice: plan.monthly_price,
        yearlyPrice: plan.yearly_price,
        restaurantLimit: plan.restaurant_limit,
        menuLimit: plan.menu_limit,
        features: plan.features,
      }),
    });
    if (res.ok) {
      toast.success("Plan duplicated", `Created "${plan.name} Copy".`);
      await loadData();
    }
  };

  const handleTogglePlan = async (plan: PlanRow) => {
    const res = await fetch("/api/admin/subscriptions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: plan.id, isActive: !plan.is_active }),
    });
    if (res.ok) {
      toast.success(
        plan.is_active ? "Plan deactivated" : "Plan activated",
        `${plan.name} is now ${plan.is_active ? "inactive" : "active"}.`
      );
      await loadData();
    }
  };

  const handleExportPayments = () => {
    downloadCsv("menupulse-payment-history.csv", [
      ["Transaction ID", "Restaurant", "Owner", "Amount", "Method", "Date", "Status"],
      ...payments.map((p) => [
        p.transaction_id,
        p.restaurant_name,
        p.owner_name,
        String(p.amount),
        p.payment_method,
        p.payment_date,
        p.status,
      ]),
    ]);
    toast.success("CSV exported");
  };

  const filteredSubs = subscriptions.filter((s) => {
    const q = searchQ.trim().toLowerCase();
    return (
      !q ||
      s.restaurant_name.toLowerCase().includes(q) ||
      s.owner_name.toLowerCase().includes(q) ||
      s.owner_email.toLowerCase().includes(q)
    );
  });

  const activeSubsCount = subscriptions.filter((s) => s.status === "active").length;
  const expiredSubsCount = subscriptions.filter((s) => s.status === "expired").length;

  const subColumns: DataTableColumn<SubscriptionRow>[] = [
    {
      key: "restaurant",
      header: "Restaurant",
      render: (r) => <span className="font-semibold text-slate-900">{r.restaurant_name}</span>,
    },
    {
      key: "owner",
      header: "Owner",
      render: (r) => (
        <div>
          <p className="text-sm font-medium text-slate-800">{r.owner_name}</p>
          <p className="text-xs text-slate-500">{r.owner_email}</p>
        </div>
      ),
    },
    {
      key: "plan",
      header: "Plan",
      render: (r) => <span className="text-xs font-medium text-slate-700">{r.plan_name}</span>,
    },
    {
      key: "cycle",
      header: "Billing Cycle",
      render: (r) => <span className="text-xs text-slate-600">{r.billing_cycle}</span>,
    },
    {
      key: "start",
      header: "Start Date",
      render: (r) => <span className="text-xs text-slate-600">{formatDate(r.start_date)}</span>,
    },
    {
      key: "renewal",
      header: "Renewal Date",
      render: (r) => <span className="text-xs text-slate-600">{formatDate(r.renewal_date)}</span>,
    },
    {
      key: "amount",
      header: "Amount",
      render: (r) => (
        <span className="text-xs font-semibold text-slate-800">
          {r.amount !== null ? `₹${r.amount.toLocaleString()}` : "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <AdminStatusBadge
          status={r.status === "active" ? "active" : r.status === "expired" ? "inactive" : "pending"}
          label={r.status}
        />
      ),
    },
  ];

  const paymentColumns: DataTableColumn<PaymentRow>[] = [
    { key: "txn", header: "Transaction ID", render: (p) => <span className="font-mono text-xs">{p.transaction_id}</span> },
    { key: "restaurant", header: "Restaurant", render: (p) => p.restaurant_name },
    { key: "owner", header: "Owner", render: (p) => p.owner_name },
    { key: "amount", header: "Amount", render: (p) => `₹${p.amount.toLocaleString()}` },
    { key: "method", header: "Payment Method", render: (p) => p.payment_method },
    { key: "date", header: "Payment Date", render: (p) => formatDate(p.payment_date) },
    { key: "status", header: "Status", render: (p) => <AdminStatusBadge status={p.status} /> },
  ];

  const tabs: Array<{
    key: SubTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { key: "plans", label: "Subscription Plans", icon: CreditCard, badge: plans.length },
    { key: "subscriptions", label: "Active Subscriptions", icon: BadgeCheck, badge: activeSubsCount },
    { key: "payments", label: "Payment History", icon: Receipt, badge: payments.length },
    { key: "revenue", label: "Revenue Analytics", icon: TrendingUp },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Subscriptions &amp; Revenue
          </h2>
          <p className="text-xs text-slate-500">
            Manage MenuPulse pricing plans, restaurant subscriptions, and billing analytics.
          </p>
        </div>

        {activeTab === "plans" && (
          <button
            type="button"
            onClick={openCreatePlan}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#06B6D4] via-[#2563EB] to-[#6366F1] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
          >
            <Plus className="h-4 w-4" /> Create Plan
          </button>
        )}
      </div>

      {/* Horizontal Segmented Nav Bar — ALL 4 TABS VISIBLE */}
      <div
        role="tablist"
        aria-label="Subscription and revenue sections"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setActiveTab(tab.key);
                setSearchQ("");
              }}
              className={`flex flex-1 min-w-[170px] items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                active
                  ? "bg-gradient-to-r from-[#06B6D4] via-[#2563EB] to-[#6366F1] text-white shadow-md shadow-blue-600/20"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                    active ? "bg-white/25 text-white" : "bg-slate-200/80 text-slate-700"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ======================= TAB 1: SUBSCRIPTION PLANS ======================= */}
      {activeTab === "plans" && (
        loading ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-6 shadow-sm transition-shadow hover:shadow-md ${
                  plan.is_active ? "border-slate-200" : "border-dashed border-slate-300 opacity-80"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-lg font-bold text-slate-900">{plan.name}</h3>
                    <AdminStatusBadge
                      status={plan.is_active ? "active" : "inactive"}
                      label={plan.is_active ? "Active" : "Inactive"}
                    />
                  </div>

                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold tracking-tight text-slate-900">
                      ₹{plan.monthly_price.toLocaleString()}
                    </span>
                    <span className="text-xs font-medium text-slate-500">/ month</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    ₹{plan.yearly_price.toLocaleString()} billed yearly
                  </p>

                  <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                    <div className="flex items-center gap-1.5 text-slate-700">
                      <Store className="h-3.5 w-3.5 text-blue-600" />
                      <span><strong>{plan.restaurant_limit}</strong> Restaurants</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-700">
                      <BookOpen className="h-3.5 w-3.5 text-violet-600" />
                      <span><strong>{plan.menu_limit}</strong> Menus</span>
                    </div>
                  </div>

                  <p className="mt-3 text-xs font-medium text-slate-500">
                    Subscribers: <strong className="text-slate-800">{plan.subscriber_count}</strong>
                  </p>

                  <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-700">
                    {plan.features.map((feat, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => openEditPlan(plan)}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDuplicatePlan(plan)}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Copy className="h-3.5 w-3.5" /> Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTogglePlan(plan)}
                    className={`inline-flex w-full items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                      plan.is_active
                        ? "bg-rose-50 text-rose-700 hover:bg-rose-100"
                        : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" />
                    {plan.is_active ? "Deactivate" : "Activate"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* ====================== TAB 2: ACTIVE SUBSCRIPTIONS ====================== */}
      {activeTab === "subscriptions" && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <KpiCard label="Total" value={subscriptions.length} tone="primary" icon={<BadgeCheck className="h-5 w-5" />} />
            <KpiCard label="Active" value={activeSubsCount} tone="success" icon={<CheckCircle2 className="h-5 w-5" />} />
            <KpiCard label="Trial" value={0} tone="cyan" icon={<Clock className="h-5 w-5" />} />
            <KpiCard label="Expired" value={expiredSubsCount} tone="warning" icon={<AlertCircle className="h-5 w-5" />} />
            <KpiCard label="Past Due" value={0} tone="default" icon={<XCircle className="h-5 w-5" />} />
          </div>

          <FilterBar>
            <SearchInput
              id="sub-search"
              label="Search subscriptions"
              value={searchQ}
              onChange={setSearchQ}
              placeholder="Search restaurant or owner..."
              className="w-full sm:w-80"
            />
          </FilterBar>

          <DataTable
            columns={subColumns}
            data={filteredSubs}
            rowKey={(s) => s.id}
            loading={loading}
            emptyState={<EmptyState icon={<BadgeCheck className="h-6 w-6" />} title="No subscriptions found" />}
          />
        </div>
      )}

      {/* ======================== TAB 3: PAYMENT HISTORY ======================== */}
      {activeTab === "payments" && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Total Transactions" value={payments.length} tone="primary" icon={<Receipt className="h-5 w-5" />} />
            <KpiCard label="Successful Payments" value={0} tone="success" icon={<CheckCircle2 className="h-5 w-5" />} />
            <KpiCard label="Failed Payments" value={0} tone="danger" icon={<XCircle className="h-5 w-5" />} />
            <KpiCard label="Refunds" value={0} tone="default" icon={<AlertCircle className="h-5 w-5" />} />
          </div>

          <FilterBar>
            <p className="text-xs text-slate-500">
              Showing actual MenuPulse subscription payments only (excludes restaurant food orders).
            </p>
            <button
              type="button"
              onClick={handleExportPayments}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
          </FilterBar>

          <DataTable
            columns={paymentColumns}
            data={payments}
            rowKey={(p) => p.id}
            loading={loading}
            emptyState={
              <EmptyState
                icon={<Receipt className="h-7 w-7" />}
                title="No subscription payments yet"
                description="Connect a payment gateway (e.g., Razorpay or Stripe) to record real subscription transactions here."
              />
            }
          />
        </div>
      )}

      {/* ======================= TAB 4: REVENUE ANALYTICS ======================= */}
      {activeTab === "revenue" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
              {(["30d", "90d", "12m"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setDateRange(r)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    dateRange === r
                      ? "bg-[#0B1228] text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {r === "30d" ? "Last 30 Days" : r === "90d" ? "Last 90 Days" : "Last 12 Months"}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleExportPayments}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Export Report
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Total Collected Revenue" value={hasBillingData ? "₹0" : "—"} helper="Subscription payments only" tone="primary" icon={<IndianRupee className="h-5 w-5" />} />
            <KpiCard label="Monthly Revenue" value={hasBillingData ? "₹0" : "—"} tone="success" icon={<TrendingUp className="h-5 w-5" />} />
            <KpiCard label="Yearly Revenue" value={hasBillingData ? "₹0" : "—"} tone="violet" icon={<CreditCard className="h-5 w-5" />} />
            <KpiCard label="Avg Subscription Value" value={hasBillingData ? "₹0" : "—"} tone="cyan" icon={<Receipt className="h-5 w-5" />} />
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <ChartCard title="Monthly Revenue Trend" subtitle="Actual MenuPulse subscription revenue">
              <EmptyState
                icon={<TrendingUp className="h-7 w-7 text-slate-300" />}
                title="No billing data connected"
                description="Revenue charts will populate automatically once subscription payments are recorded. Restaurant food-order totals are intentionally excluded."
              />
            </ChartCard>
            <ChartCard title="Revenue by Plan" subtitle="Breakdown across Starter, Pro, and Enterprise">
              <EmptyState
                icon={<CreditCard className="h-7 w-7 text-slate-300" />}
                title="No plan revenue data yet"
                description="Assign plans and connect billing to see revenue distribution."
              />
            </ChartCard>
          </div>
        </div>
      )}

      {/* Create / Edit Plan Modal */}
      <ConfirmDialog
        open={planModalOpen}
        title={editingPlan ? `Edit Plan: ${editingPlan.name}` : "Create Subscription Plan"}
        description="Configure pricing, restaurant limits, menu limits, and included features."
        confirmLabel={editingPlan ? "Save Changes" : "Create Plan"}
        loading={savingPlan}
        onConfirm={handleSavePlan}
        onCancel={() => setPlanModalOpen(false)}
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Plan Name</label>
            <input
              type="text"
              value={planForm.name}
              onChange={(e) => setPlanForm((f) => ({ ...f, name: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Monthly Price (₹)</label>
              <input
                type="number"
                min="0"
                value={planForm.monthlyPrice}
                onChange={(e) => setPlanForm((f) => ({ ...f, monthlyPrice: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Yearly Price (₹)</label>
              <input
                type="number"
                min="0"
                value={planForm.yearlyPrice}
                onChange={(e) => setPlanForm((f) => ({ ...f, yearlyPrice: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Restaurant Limit</label>
              <input
                type="number"
                min="1"
                value={planForm.restaurantLimit}
                onChange={(e) => setPlanForm((f) => ({ ...f, restaurantLimit: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Menu Limit</label>
              <input
                type="number"
                min="1"
                value={planForm.menuLimit}
                onChange={(e) => setPlanForm((f) => ({ ...f, menuLimit: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Features (one per line)</label>
            <textarea
              rows={4}
              value={planForm.featuresText}
              onChange={(e) => setPlanForm((f) => ({ ...f, featuresText: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 p-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
        </div>
      </ConfirmDialog>
    </div>
  );
}
