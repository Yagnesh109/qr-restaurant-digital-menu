"use client";

import Link from "next/link";
import { Store, PlusCircle, X, AlertTriangle } from "lucide-react";
import { useOwner } from "@/components/owner/OwnerContext";

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 text-sm text-stone-600">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  tone = "default",
  icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "default" | "brand" | "success" | "warning" | "danger";
  icon?: React.ReactNode;
}) {
  const toneClass: Record<string, string> = {
    default: "border-stone-200 bg-white",
    brand: "border-brand-200 bg-brand-50/40",
    success: "border-emerald-200 bg-emerald-50/50",
    warning: "border-amber-200 bg-amber-50/60",
    danger: "border-red-200 bg-red-50/50",
  };
  const valueClass: Record<string, string> = {
    default: "text-stone-900",
    brand: "text-brand-700",
    success: "text-emerald-800",
    warning: "text-amber-800",
    danger: "text-red-700",
  };

  return (
    <div className={`rounded-2xl border p-5 shadow-sm ${toneClass[tone]}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold text-stone-500">{label}</p>
        {icon && <div className="text-stone-400">{icon}</div>}
      </div>
      <p className={`mt-2 text-2xl font-extrabold tracking-tight tabular-nums ${valueClass[tone]}`}>
        {value}
      </p>
      {hint && <p className="mt-1 text-[11px] text-stone-500">{hint}</p>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-3xl border-2 border-dashed border-stone-200 bg-white p-10 text-center">
      {icon && (
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-100 text-stone-400">
          {icon}
        </div>
      )}
      <h2 className="text-base font-bold text-stone-900">{title}</h2>
      <p className="mx-auto mt-1 max-w-md text-sm text-stone-500">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-4" aria-label="Loading content">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-2xl border border-stone-200 bg-white p-5">
            <div className="h-3 w-20 animate-pulse rounded bg-stone-200" />
            <div className="mt-3 h-7 w-16 animate-pulse rounded bg-stone-200" />
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-stone-200 bg-white p-6 space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-10 w-full animate-pulse rounded-xl bg-stone-100" />
        ))}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          {destructive && (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-extrabold text-stone-900">{title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-stone-600">{message}</p>
          </div>
        </div>
        {children && <div className="mt-4">{children}</div>}
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-60 ${
              destructive
                ? "bg-red-600 hover:bg-red-700"
                : "bg-brand-600 hover:bg-brand-700"
            }`}
          >
            {loading ? "Working..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function DetailDrawer({
  open,
  title,
  subtitle,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <div className="relative z-10 flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-stone-200 px-6 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-extrabold text-stone-900">{title}</h2>
            {subtitle && (
              <p className="mt-0.5 truncate text-xs text-stone-500">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="rounded-xl p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export function RestaurantContextRequired({
  featureName,
}: {
  featureName: string;
}) {
  const { restaurants, setSelectedRestaurantId, loading } = useOwner();

  if (loading) return <LoadingSkeleton rows={3} />;

  if (restaurants.length === 0) {
    return (
      <EmptyState
        icon={<Store className="h-6 w-6" />}
        title="Add your first restaurant"
        description={`Create a restaurant profile to start using ${featureName}.`}
        action={
          <Link
            href="/dashboard/onboarding"
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-700"
          >
            <PlusCircle className="h-4 w-4" /> Add Restaurant
          </Link>
        }
      />
    );
  }

  return (
    <div className="rounded-3xl border border-stone-200 bg-white p-8 shadow-sm">
      <div className="mx-auto max-w-2xl text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
          <Store className="h-6 w-6" />
        </div>
        <h2 className="mt-3 text-lg font-extrabold text-stone-900">
          Select a restaurant to manage {featureName}
        </h2>
        <p className="mt-1 text-sm text-stone-500">
          Choose one of your restaurants below to keep all changes scoped to the right location.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {restaurants.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedRestaurantId(r.id)}
              className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-left transition hover:border-brand-400 hover:bg-brand-50/40"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-stone-900">{r.name}</p>
                <p className="truncate text-xs text-stone-500">{r.address}</p>
              </div>
              <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold capitalize text-stone-600 border border-stone-200">
                {r.status.replace("_", " ")}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
