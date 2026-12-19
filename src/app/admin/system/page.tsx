"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Settings,
  Mail,
  HardDrive,
  Activity,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ShieldCheck,
  Send,
} from "lucide-react";
import {
  AdminStatusBadge,
  EmptyState,
  KpiCard,
  LoadingSkeleton,
  useToast,
} from "@/components/admin/AdminUI";

type SysTab = "general" | "email" | "storage" | "health";

interface SystemPayload {
  checkedAt: string;
  general: {
    platformName: string;
    defaultLanguage: string;
    defaultCurrency: string;
    timezone: string;
    platformUrl: string;
    maintenanceMode: boolean;
  };
  email: {
    provider: string;
    host: string;
    port: string;
    senderName: string;
    senderEmail: string;
    configured: boolean;
  };
  storage: {
    provider: string;
    cloudinaryConfigured: boolean;
    cloudinaryFolder: string | null;
    localUploadDir: string;
    localFileCount: number;
    localSizeMb: number;
  };
  health: Array<{
    name: string;
    status: "healthy" | "warning" | "critical";
    detail: string;
  }>;
}

export default function SystemManagementPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<SysTab>("general");
  const [data, setData] = useState<SystemPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await fetch("/api/admin/system");
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const tabs: Array<{ key: SysTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { key: "general", label: "General Settings", icon: Settings },
    { key: "email", label: "Email Configuration", icon: Mail },
    { key: "storage", label: "Storage Settings", icon: HardDrive },
    { key: "health", label: "System Health", icon: Activity },
  ];

  const statusIcon = (s: "healthy" | "warning" | "critical") => {
    if (s === "healthy") return <CheckCircle2 className="h-5 w-5 text-emerald-600" />;
    if (s === "warning") return <AlertTriangle className="h-5 w-5 text-amber-500" />;
    return <XCircle className="h-5 w-5 text-rose-600" />;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            System Management Center
          </h2>
          <p className="text-xs text-slate-500">
            Platform configuration, email/storage status, and live health checks.
          </p>
        </div>

        <button
          type="button"
          onClick={() => load(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          Re-check Health
        </button>
      </div>

      {/* Four Visible Tabs */}
      <div
        role="tablist"
        aria-label="System management sections"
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
              onClick={() => setActiveTab(tab.key)}
              className={`flex flex-1 min-w-[165px] items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                active
                  ? "bg-gradient-to-r from-[#06B6D4] via-[#2563EB] to-[#6366F1] text-white shadow-md shadow-blue-600/20"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {loading && !data ? (
        <LoadingSkeleton rows={5} />
      ) : !data ? (
        <EmptyState title="Unable to load system status" />
      ) : (
        <>
          {/* TAB 1: GENERAL SETTINGS */}
          {activeTab === "general" && (
            <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:grid-cols-2">
              {[
                { label: "Platform Name", value: data.general.platformName },
                { label: "Default Language", value: data.general.defaultLanguage.toUpperCase() },
                { label: "Default Currency", value: data.general.defaultCurrency },
                { label: "Timezone", value: data.general.timezone },
                { label: "Platform URL", value: data.general.platformUrl },
              ].map((item) => (
                <div key={item.label} className="rounded-xl bg-slate-50 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    {item.label}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{item.value}</p>
                </div>
              ))}
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Maintenance Mode
                </p>
                <div className="mt-1.5">
                  <AdminStatusBadge
                    status={data.general.maintenanceMode ? "pending" : "active"}
                    label={data.general.maintenanceMode ? "Enabled" : "Operational"}
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: EMAIL CONFIGURATION */}
          {activeTab === "email" && (
            <div className="space-y-4">
              <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Email Provider</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{data.email.provider}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Configuration Status</p>
                  <div className="mt-1.5">
                    <AdminStatusBadge
                      status={data.email.configured ? "active" : "pending"}
                      label={data.email.configured ? "Configured" : "Not Configured (Mocked)"}
                    />
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">SMTP Host / Port</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{data.email.host} : {data.email.port}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Sender</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{data.email.senderName} ({data.email.senderEmail})</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-xs text-amber-900">
                <span className="flex items-center gap-2 font-medium">
                  <ShieldCheck className="h-4 w-4 text-amber-600" />
                  SMTP passwords and API secrets are never exposed in the admin UI.
                </span>
                <button
                  type="button"
                  onClick={() =>
                    toast.info(
                      "Test email",
                      data.email.configured
                        ? "SMTP is configured."
                        : "Email delivery is currently queued in DB only (no SMTP host set)."
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  <Send className="h-3.5 w-3.5" /> Test Email
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: STORAGE SETTINGS */}
          {activeTab === "storage" && (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <KpiCard label="Storage Provider" value={data.storage.provider} tone="primary" icon={<HardDrive className="h-5 w-5" />} />
                <KpiCard label="Local Files" value={data.storage.localFileCount} tone="cyan" icon={<HardDrive className="h-5 w-5" />} />
                <KpiCard label="Local Size Used" value={`${data.storage.localSizeMb} MB`} tone="violet" icon={<HardDrive className="h-5 w-5" />} />
                <KpiCard
                  label="Cloudinary Status"
                  value={data.storage.cloudinaryConfigured ? "Connected" : "Local Mode"}
                  tone={data.storage.cloudinaryConfigured ? "success" : "default"}
                  icon={<ShieldCheck className="h-5 w-5" />}
                />
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 text-xs text-slate-600 shadow-sm space-y-1.5">
                <p><strong>Local Upload Path:</strong> {data.storage.localUploadDir}</p>
                {data.storage.cloudinaryFolder && (
                  <p><strong>Cloudinary Folder:</strong> {data.storage.cloudinaryFolder}</p>
                )}
                <p className="pt-1 text-slate-400">API keys and secrets are intentionally hidden for security.</p>
              </div>
            </div>
          )}

          {/* TAB 4: SYSTEM HEALTH */}
          {activeTab === "health" && (
            <div className="space-y-4">
              <p className="text-xs text-slate-500">
                Last checked: <strong>{new Date(data.checkedAt).toLocaleString("en-IN")}</strong>
              </p>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {data.health.map((item) => (
                  <div
                    key={item.name}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{item.name}</p>
                        <p className="mt-1 text-xs text-slate-500">{item.detail}</p>
                      </div>
                      {statusIcon(item.status)}
                    </div>
                    <div className="mt-4">
                      <AdminStatusBadge
                        status={
                          item.status === "healthy"
                            ? "active"
                            : item.status === "warning"
                              ? "pending"
                              : "suspended"
                        }
                        label={item.status}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
