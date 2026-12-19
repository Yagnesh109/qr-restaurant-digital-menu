"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  UserCog,
  Shield,
  FileText,
  CheckCircle2,
  UserX,
  Lock,
  Activity,
} from "lucide-react";
import {
  AdminStatusBadge,
  DataTable,
  EmptyState,
  FilterBar,
  KpiCard,
  SearchInput,
  useToast,
  type DataTableColumn,
} from "@/components/admin/AdminUI";

type AdminTab = "admins" | "roles" | "audit";

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: string;
  verified: boolean;
  is_blocked: boolean;
  last_login: string;
  created_at: string;
}

interface AuditLogRow {
  id: string;
  actor_email: string | null;
  action: string;
  target_type: string;
  target_id: string;
  reason: string | null;
  created_at: string;
}

const PERMISSION_MODULES = [
  "Business Management",
  "User Management",
  "Subscriptions",
  "Analytics",
  "Moderation",
  "Communication",
  "Customization",
  "Administration",
  "System Settings",
];

const INITIAL_MATRIX: Record<string, Record<string, boolean>> = {
  "Super Admin": Object.fromEntries(PERMISSION_MODULES.map((m) => [m, true])),
  "Platform Admin": {
    "Business Management": true,
    "User Management": true,
    Subscriptions: true,
    Analytics: true,
    Moderation: true,
    Communication: true,
    Customization: true,
    Administration: false,
    "System Settings": false,
  },
  "Support Admin": {
    "Business Management": true,
    "User Management": true,
    Subscriptions: false,
    Analytics: true,
    Moderation: true,
    Communication: true,
    Customization: false,
    Administration: false,
    "System Settings": false,
  },
  "Moderation Admin": {
    "Business Management": false,
    "User Management": true,
    Subscriptions: false,
    Analytics: false,
    Moderation: true,
    Communication: true,
    Customization: false,
    Administration: false,
    "System Settings": false,
  },
};

function formatDateTime(d: string): string {
  const parsed = new Date(d);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdministrationCenterPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<AdminTab>("admins");
  const [admins, setAdmins] = useState<AdminUserRow[]>([]);
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [matrix, setMatrix] = useState(INITIAL_MATRIX);
  const [searchQ, setSearchQ] = useState("");
  const [moduleFilter, setModuleFilter] = useState("all");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, lRes] = await Promise.all([
        fetch("/api/admin/users?role=admin"),
        fetch("/api/admin/audit-logs"),
      ]);
      if (uRes.ok) {
        const uData = await uRes.json();
        setAdmins(uData.users || []);
      }
      if (lRes.ok) {
        const lData = await lRes.json();
        setLogs(lData.logs || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const togglePermission = (role: string, mod: string) => {
    if (role === "Super Admin") {
      toast.warning("Locked role", "Super Admin permissions cannot be modified.");
      return;
    }
    setMatrix((prev) => ({
      ...prev,
      [role]: { ...prev[role], [mod]: !prev[role][mod] },
    }));
  };

  const adminCols: DataTableColumn<AdminUserRow>[] = [
    { key: "name", header: "Name", render: (r) => <span className="font-semibold text-slate-900">{r.name}</span> },
    { key: "email", header: "Email", render: (r) => <span className="text-xs text-slate-600">{r.email}</span> },
    { key: "role", header: "Role", render: () => <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">Super Admin</span> },
    { key: "login", header: "Last Login", render: (r) => <span className="text-xs text-slate-600">{formatDateTime(r.last_login)}</span> },
    { key: "status", header: "Status", render: (r) => <AdminStatusBadge status={r.is_blocked ? "suspended" : "active"} label={r.is_blocked ? "Inactive" : "Active"} /> },
  ];

  const filteredLogs = logs.filter((l) => {
    const q = searchQ.trim().toLowerCase();
    const matchQ =
      !q ||
      (l.actor_email || "").toLowerCase().includes(q) ||
      l.action.toLowerCase().includes(q) ||
      (l.reason || "").toLowerCase().includes(q);
    const matchMod = moduleFilter === "all" || l.target_type === moduleFilter;
    return matchQ && matchMod;
  });

  const logCols: DataTableColumn<AuditLogRow>[] = [
    { key: "time", header: "Timestamp", render: (r) => <span className="text-xs text-slate-500">{formatDateTime(r.created_at)}</span> },
    { key: "admin", header: "Admin", render: (r) => <span className="text-xs font-medium text-slate-800">{r.actor_email || "System"}</span> },
    { key: "action", header: "Action", render: (r) => <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700">{r.action}</span> },
    { key: "module", header: "Module", render: (r) => <span className="capitalize text-xs text-slate-600">{r.target_type}</span> },
    { key: "desc", header: "Description", render: (r) => <span className="block max-w-xs truncate text-xs text-slate-600">{r.reason || "—"}</span> },
  ];

  const uniqueModules = Array.from(new Set(logs.map((l) => l.target_type)));
  const activeAdmins = admins.filter((a) => !a.is_blocked).length;
  const inactiveAdmins = admins.filter((a) => a.is_blocked).length;
  const securityEvents = logs.filter((l) => l.action.includes("user.") || l.action.includes("suspend")).length;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Administration Center
        </h2>
        <p className="text-xs text-slate-500">
          Manage administrator accounts, RBAC permission matrices, and security audit logs.
        </p>
      </div>

      {/* Three Visible Tabs */}
      <div
        role="tablist"
        aria-label="Administration sections"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm"
      >
        {(
          [
            { key: "admins", label: "Admin Users", icon: UserCog, count: admins.length },
            { key: "roles", label: "Roles & Permissions", icon: Shield },
            { key: "audit", label: "Audit Logs", icon: FileText, count: logs.length },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={`flex flex-1 min-w-[170px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all ${
                active
                  ? "bg-gradient-to-r from-[#06B6D4] via-[#2563EB] to-[#6366F1] text-white shadow-md shadow-blue-600/20"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
              {"count" in tab && tab.count !== undefined && (
                <span className={`inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold ${active ? "bg-white/25 text-white" : "bg-slate-200/80 text-slate-700"}`}>
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: ADMIN USERS */}
      {activeTab === "admins" && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <KpiCard label="Total Administrators" value={admins.length} tone="primary" icon={<UserCog className="h-5 w-5" />} />
            <KpiCard label="Active Administrators" value={activeAdmins} tone="success" icon={<CheckCircle2 className="h-5 w-5" />} />
            <KpiCard label="Inactive Administrators" value={inactiveAdmins} tone="default" icon={<UserX className="h-5 w-5" />} />
          </div>
          <DataTable columns={adminCols} data={admins} rowKey={(a) => a.id} loading={loading} emptyState={<EmptyState title="No administrators found" />} />
        </div>
      )}

      {/* TAB 2: ROLES & PERMISSIONS */}
      {activeTab === "roles" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Permission Matrix</h3>
              <p className="text-xs text-slate-500">Super Admin permissions are locked to prevent accidental self-demotion.</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">
              <Lock className="h-3 w-3" /> Protected RBAC
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-[#0B1228] text-white">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">Module</th>
                  {Object.keys(matrix).map((role) => (
                    <th key={role} className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide">
                      {role}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {PERMISSION_MODULES.map((mod) => (
                  <tr key={mod} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-xs font-semibold text-slate-800">{mod}</td>
                    {Object.keys(matrix).map((role) => {
                      const checked = matrix[role][mod];
                      const locked = role === "Super Admin";
                      return (
                        <td key={role} className="px-4 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={locked}
                            onChange={() => togglePermission(role, mod)}
                            aria-label={`${role} access to ${mod}`}
                            className="h-4 w-4 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: AUDIT LOGS */}
      {activeTab === "audit" && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <KpiCard label="Total Activities" value={logs.length} tone="primary" icon={<Activity className="h-5 w-5" />} />
            <KpiCard label="Admin Actions" value={logs.length} tone="violet" icon={<FileText className="h-5 w-5" />} />
            <KpiCard label="Security Events" value={securityEvents} tone="warning" icon={<Shield className="h-5 w-5" />} />
          </div>

          <FilterBar>
            <SearchInput
              id="audit-search"
              label="Search audit logs"
              value={searchQ}
              onChange={setSearchQ}
              placeholder="Search actor, action, or reason..."
              className="w-full sm:w-80"
            />
            <select
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              aria-label="Filter by module"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="all">All Modules</option>
              {uniqueModules.map((m) => (
                <option key={m} value={m} className="capitalize">{m}</option>
              ))}
            </select>
          </FilterBar>

          <DataTable
            columns={logCols}
            data={filteredLogs}
            rowKey={(l) => l.id}
            loading={loading}
            emptyState={<EmptyState icon={<FileText className="h-6 w-6" />} title="No audit logs found" />}
          />
        </div>
      )}
    </div>
  );
}
