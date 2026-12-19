"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Users,
  UserCheck,
  ShieldCheck,
  UserPlus,
  UserX,
  Lock,
  Unlock,
  Mail,
  Phone,
  Calendar,
} from "lucide-react";
import {
  AdminStatusBadge,
  ConfirmDialog,
  DataTable,
  DetailDrawer,
  EmptyState,
  FilterBar,
  KpiCard,
  SearchInput,
  useToast,
  type DataTableColumn,
} from "@/components/admin/AdminUI";

type UserTab = "all" | "blocked";

interface UserRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  verified: boolean;
  is_blocked: boolean;
  is_new: boolean;
  account_status: "active" | "blocked";
  block_reason: string | null;
  blocked_date: string | null;
  blocked_by: string | null;
  created_at: string;
  last_login: string;
}

const PAGE_SIZE = 10;

function formatDate(d: string | null): string {
  if (!d) return "—";
  const parsed = new Date(d);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function getInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || "")
      .join("") || "U"
  );
}

export default function UsersManagementPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<UserTab>("all");
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQ, setSearchQ] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [selectedUser, setSelectedUser] = useState<UserRow | null>(null);
  const [actionTarget, setActionTarget] = useState<{
    user: UserRow;
    action: "block" | "unblock";
  } | null>(null);
  const [actionReason, setActionReason] = useState("");
  const [processing, setProcessing] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users");
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const submitAction = async () => {
    if (!actionTarget) return;
    setProcessing(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: actionTarget.user.id,
          action: actionTarget.action,
          reason: actionReason.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error("Action failed", data.error || "Unable to update user.");
        return;
      }
      toast.success(
        actionTarget.action === "block" ? "User blocked" : "User unblocked",
        `${actionTarget.user.name} has been ${actionTarget.action}ed.`
      );
      setActionTarget(null);
      setSelectedUser(null);
      setActionReason("");
      await loadUsers();
    } finally {
      setProcessing(false);
    }
  };

  const nowMs = Date.now();
  const filteredAll = users.filter((u) => {
    const q = searchQ.trim().toLowerCase();
    const matchQ =
      !q ||
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.phone.toLowerCase().includes(q);
    const matchRole = roleFilter === "all" || u.role === roleFilter;
    const matchStatus = statusFilter === "all" || u.account_status === statusFilter;
    const createdMs = new Date(u.created_at).getTime();
    const matchDate =
      dateFilter === "all" ||
      (dateFilter === "7d" && createdMs >= nowMs - 7 * 86400000) ||
      (dateFilter === "30d" && createdMs >= nowMs - 30 * 86400000);
    return matchQ && matchRole && matchStatus && matchDate;
  });

  const blockedUsers = users.filter((u) => u.is_blocked);
  const filteredBlocked = blockedUsers.filter((u) => {
    const q = searchQ.trim().toLowerCase();
    return (
      !q ||
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q)
    );
  });

  const paginatedAll = filteredAll.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const allColumns: DataTableColumn<UserRow>[] = [
    {
      key: "user",
      header: "User",
      render: (r) => (
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
            {getInitials(r.name)}
          </span>
          <div>
            <p className="font-semibold text-slate-900">{r.name}</p>
            <p className="text-xs text-slate-500">{r.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: (r) => (
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-slate-700">
          {r.role}
        </span>
      ),
    },
    {
      key: "verified",
      header: "Verification",
      render: (r) => (
        <AdminStatusBadge
          status={r.verified ? "active" : "pending"}
          label={r.verified ? "Verified" : "Unverified"}
        />
      ),
    },
    { key: "reg", header: "Registered", render: (r) => <span className="text-xs text-slate-600">{formatDate(r.created_at)}</span> },
    { key: "login", header: "Last Login", render: (r) => <span className="text-xs text-slate-600">{formatDate(r.last_login)}</span> },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <AdminStatusBadge
          status={r.is_blocked ? "suspended" : "active"}
          label={r.is_blocked ? "Blocked" : "Active"}
        />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (r) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setSelectedUser(r)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            View
          </button>
          {r.is_blocked ? (
            <button
              type="button"
              onClick={() => setActionTarget({ user: r, action: "unblock" })}
              className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
            >
              Unblock
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActionTarget({ user: r, action: "block" })}
              className="rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              Block
            </button>
          )}
        </div>
      ),
    },
  ];

  const blockedColumns: DataTableColumn<UserRow>[] = [
    { key: "name", header: "User Name", render: (r) => <span className="font-semibold text-slate-900">{r.name}</span> },
    { key: "email", header: "Email", render: (r) => <span className="text-xs text-slate-600">{r.email}</span> },
    { key: "role", header: "Role", render: (r) => <span className="capitalize text-xs font-medium">{r.role}</span> },
    { key: "reason", header: "Block Reason", render: (r) => <span className="text-xs text-slate-600">{r.block_reason || "—"}</span> },
    { key: "date", header: "Blocked Date", render: (r) => <span className="text-xs text-slate-600">{formatDate(r.blocked_date)}</span> },
    { key: "by", header: "Blocked By", render: (r) => <span className="text-xs text-slate-600">{r.blocked_by || "Admin"}</span> },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setActionTarget({ user: r, action: "unblock" });
          }}
          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
        >
          <Unlock className="h-3.5 w-3.5" /> Unblock
        </button>
      ),
    },
  ];

  const activeUsersCount = users.filter((u) => !u.is_blocked).length;
  const verifiedUsersCount = users.filter((u) => u.verified).length;
  const newUsersCount = users.filter((u) => u.is_new).length;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          User Management
        </h2>
        <p className="text-xs text-slate-500">
          Manage platform users, verify account status, and handle blocked accounts.
        </p>
      </div>

      {/* Prominent Two-Tab Bar */}
      <div
        role="tablist"
        aria-label="User management sections"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm"
      >
        {(
          [
            { key: "all", label: "All Users", icon: Users, count: users.length },
            { key: "blocked", label: "Blocked Users", icon: UserX, count: blockedUsers.length },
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
              onClick={() => {
                setActiveTab(tab.key);
                setSearchQ("");
                setPage(1);
              }}
              className={`flex flex-1 min-w-[180px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all ${
                active
                  ? "bg-gradient-to-r from-[#06B6D4] via-[#2563EB] to-[#6366F1] text-white shadow-md shadow-blue-600/20"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
              <span
                className={`inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                  active
                    ? "bg-white/25 text-white"
                    : tab.key === "blocked" && tab.count > 0
                      ? "bg-rose-100 text-rose-700"
                      : "bg-slate-200/80 text-slate-700"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: ALL USERS */}
      {activeTab === "all" && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Total Users" value={users.length} tone="primary" icon={<Users className="h-5 w-5" />} />
            <KpiCard label="Active Users" value={activeUsersCount} tone="success" icon={<UserCheck className="h-5 w-5" />} />
            <KpiCard label="Verified Users" value={verifiedUsersCount} tone="violet" icon={<ShieldCheck className="h-5 w-5" />} />
            <KpiCard label="Newly Registered (7d)" value={newUsersCount} tone="cyan" icon={<UserPlus className="h-5 w-5" />} />
          </div>

          <FilterBar>
            <SearchInput
              id="users-search"
              label="Search users"
              value={searchQ}
              onChange={(v) => { setSearchQ(v); setPage(1); }}
              placeholder="Search name, email, or phone..."
              className="w-full sm:w-72"
            />
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={roleFilter}
                onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
                aria-label="Filter by role"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
              >
                <option value="all">All Roles</option>
                <option value="owner">Owner</option>
                <option value="admin">Admin</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                aria-label="Filter by status"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="blocked">Blocked</option>
              </select>
              <select
                value={dateFilter}
                onChange={(e) => { setDateFilter(e.target.value); setPage(1); }}
                aria-label="Filter by registration date"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
              >
                <option value="all">All Time</option>
                <option value="7d">Last 7 Days</option>
                <option value="30d">Last 30 Days</option>
              </select>
            </div>
          </FilterBar>

          <DataTable
            columns={allColumns}
            data={paginatedAll}
            rowKey={(u) => u.id}
            loading={loading}
            onRowClick={(u) => setSelectedUser(u)}
            pagination={{
              page,
              pageSize: PAGE_SIZE,
              total: filteredAll.length,
              onPageChange: setPage,
            }}
            emptyState={
              <EmptyState
                icon={<Users className="h-6 w-6" />}
                title="No users match your filters"
              />
            }
          />
        </div>
      )}

      {/* TAB 2: BLOCKED USERS */}
      {activeTab === "blocked" && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <KpiCard label="Blocked Users" value={blockedUsers.length} tone="danger" icon={<Lock className="h-5 w-5" />} />
            <KpiCard label="Recently Blocked" value={blockedUsers.filter((u) => u.is_new).length} tone="warning" icon={<UserX className="h-5 w-5" />} />
            <KpiCard label="Blocked by Admin" value={blockedUsers.length} tone="default" icon={<ShieldCheck className="h-5 w-5" />} />
          </div>

          <FilterBar>
            <SearchInput
              id="blocked-users-search"
              label="Search blocked users"
              value={searchQ}
              onChange={setSearchQ}
              placeholder="Search blocked users..."
              className="w-full sm:w-80"
            />
          </FilterBar>

          <DataTable
            columns={blockedColumns}
            data={filteredBlocked}
            rowKey={(u) => u.id}
            loading={loading}
            emptyState={
              <EmptyState
                icon={<ShieldCheck className="h-7 w-7 text-emerald-500" />}
                title="No blocked users"
                description="All platform user accounts are currently in good standing."
              />
            }
          />
        </div>
      )}

      {/* User Detail Drawer */}
      <DetailDrawer
        open={Boolean(selectedUser)}
        title={selectedUser?.name || "User Details"}
        subtitle={selectedUser?.email}
        onClose={() => setSelectedUser(null)}
        footer={
          selectedUser && (
            <div className="flex justify-end gap-2">
              {selectedUser.is_blocked ? (
                <button
                  type="button"
                  onClick={() => setActionTarget({ user: selectedUser, action: "unblock" })}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Unlock className="h-3.5 w-3.5" /> Unblock User
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActionTarget({ user: selectedUser, action: "block" })}
                  className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  <Lock className="h-3.5 w-3.5" /> Block User
                </button>
              )}
            </div>
          )
        }
      >
        {selectedUser && (
          <div className="space-y-4 text-xs text-slate-700">
            <div className="flex items-center gap-2">
              <AdminStatusBadge
                status={selectedUser.is_blocked ? "suspended" : "active"}
                label={selectedUser.is_blocked ? "Blocked" : "Active"}
              />
              <AdminStatusBadge
                status={selectedUser.verified ? "active" : "pending"}
                label={selectedUser.verified ? "Verified" : "Unverified"}
              />
            </div>

            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-slate-400" /> {selectedUser.email}</p>
              <p className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-slate-400" /> {selectedUser.phone || "No phone"}</p>
              <p className="flex items-center gap-2"><Calendar className="h-3.5 w-3.5 text-slate-400" /> Joined {formatDate(selectedUser.created_at)}</p>
              <p className="capitalize"><strong>Role:</strong> {selectedUser.role}</p>
              <p><strong>Last Login:</strong> {formatDate(selectedUser.last_login)}</p>
            </div>
          </div>
        )}
      </DetailDrawer>

      {/* Block / Unblock Confirmation */}
      <ConfirmDialog
        open={Boolean(actionTarget)}
        title={actionTarget?.action === "block" ? "Block User" : "Unblock User"}
        description={`Are you sure you want to ${actionTarget?.action} "${actionTarget?.user.name}"?`}
        confirmLabel={actionTarget?.action === "block" ? "Block User" : "Unblock User"}
        variant={actionTarget?.action === "block" ? "danger" : "primary"}
        loading={processing}
        onConfirm={submitAction}
        onCancel={() => {
          setActionTarget(null);
          setActionReason("");
        }}
      >
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Reason (optional)
          </label>
          <textarea
            rows={2}
            value={actionReason}
            onChange={(e) => setActionReason(e.target.value)}
            placeholder="Note for audit log..."
            className="w-full rounded-xl border border-slate-200 p-2.5 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
      </ConfirmDialog>
    </div>
  );
}
