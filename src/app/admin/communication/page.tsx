"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bell,
  Megaphone,
  Send,
  Clock,
  FileText,
  Plus,
  Edit3,
  Eye,
  Trash2,
  CheckCircle2,
  EyeOff,
} from "lucide-react";
import {
  AdminStatusBadge,
  ConfirmDialog,
  DataTable,
  DetailDrawer,
  EmptyState,
  KpiCard,
  LoadingSkeleton,
  useToast,
  type DataTableColumn,
} from "@/components/admin/AdminUI";

type CommTab = "notifications" | "announcements";

interface NotificationRow {
  id: string;
  title: string;
  message: string;
  type: string;
  target_audience: string;
  delivery_channel: string;
  schedule_date: string | null;
  status: string;
  created_at: string;
}

interface AnnouncementRow {
  id: string;
  title: string;
  description: string;
  content: string;
  category: string;
  audience: string;
  publish_date: string | null;
  expiry_date: string | null;
  status: string;
  created_at: string;
}

function formatDate(d: string | null): string {
  if (!d) return "—";
  const parsed = new Date(d);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export default function CommunicationPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<CommTab>("notifications");
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementRow[]>([]);

  // Notification composer state
  const [notifForm, setNotifForm] = useState({
    title: "",
    message: "",
    type: "info" as "info" | "warning" | "promotion" | "system",
    targetAudience: "all_owners" as "all_owners" | "selected_owners" | "selected_restaurants",
    deliveryChannel: "email" as "email" | "in_app" | "sms" | "all",
    scheduleDate: "",
  });
  const [sendingNotif, setSendingNotif] = useState(false);

  // Announcement modal / preview / delete
  const [annModalOpen, setAnnModalOpen] = useState(false);
  const [editingAnn, setEditingAnn] = useState<AnnouncementRow | null>(null);
  const [previewAnn, setPreviewAnn] = useState<AnnouncementRow | null>(null);
  const [deleteAnnTarget, setDeleteAnnTarget] = useState<AnnouncementRow | null>(null);
  const [savingAnn, setSavingAnn] = useState(false);
  const [annForm, setAnnForm] = useState({
    title: "",
    description: "",
    content: "",
    category: "Product Update",
    audience: "All Owners",
    publishDate: "",
    expiryDate: "",
    status: "draft" as "draft" | "scheduled" | "published",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/communication");
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
        setAnnouncements(data.announcements || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const submitNotification = async (status: "draft" | "scheduled" | "sent") => {
    if (notifForm.title.trim().length < 2 || notifForm.message.trim().length < 2) {
      toast.warning("Missing fields", "Please enter both a title and message.");
      return;
    }
    if (status === "scheduled" && !notifForm.scheduleDate) {
      toast.warning("Schedule date required", "Please choose a schedule date.");
      return;
    }
    setSendingNotif(true);
    try {
      const res = await fetch("/api/admin/communication", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "notification",
          ...notifForm,
          scheduleDate: notifForm.scheduleDate || null,
          status,
        }),
      });
      if (!res.ok) {
        toast.error("Failed to save notification");
        return;
      }
      toast.success(
        status === "sent"
          ? "Notification sent"
          : status === "scheduled"
            ? "Notification scheduled"
            : "Draft saved"
      );
      setNotifForm({
        title: "",
        message: "",
        type: "info",
        targetAudience: "all_owners",
        deliveryChannel: "email",
        scheduleDate: "",
      });
      await loadData();
    } finally {
      setSendingNotif(false);
    }
  };

  const openCreateAnn = () => {
    setEditingAnn(null);
    setAnnForm({
      title: "",
      description: "",
      content: "",
      category: "Product Update",
      audience: "All Owners",
      publishDate: "",
      expiryDate: "",
      status: "draft",
    });
    setAnnModalOpen(true);
  };

  const openEditAnn = (a: AnnouncementRow) => {
    setEditingAnn(a);
    setAnnForm({
      title: a.title,
      description: a.description,
      content: a.content,
      category: a.category,
      audience: a.audience,
      publishDate: a.publish_date || "",
      expiryDate: a.expiry_date || "",
      status: (a.status as "draft" | "scheduled" | "published") || "draft",
    });
    setAnnModalOpen(true);
  };

  const saveAnnouncement = async () => {
    if (annForm.title.trim().length < 2) {
      toast.warning("Title required", "Please enter an announcement title.");
      return;
    }
    setSavingAnn(true);
    try {
      const res = await fetch("/api/admin/communication", {
        method: editingAnn ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "announcement",
          ...(editingAnn ? { id: editingAnn.id } : {}),
          ...annForm,
          publishDate: annForm.publishDate || null,
          expiryDate: annForm.expiryDate || null,
        }),
      });
      if (!res.ok) {
        toast.error("Failed to save announcement");
        return;
      }
      toast.success(editingAnn ? "Announcement updated" : "Announcement created");
      setAnnModalOpen(false);
      await loadData();
    } finally {
      setSavingAnn(false);
    }
  };

  const togglePublishAnn = async (a: AnnouncementRow) => {
    const nextStatus = a.status === "published" ? "draft" : "published";
    const res = await fetch("/api/admin/communication", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "announcement", id: a.id, status: nextStatus }),
    });
    if (res.ok) {
      toast.success(nextStatus === "published" ? "Published" : "Unpublished");
      await loadData();
    }
  };

  const confirmDeleteAnn = async () => {
    if (!deleteAnnTarget) return;
    const res = await fetch(
      `/api/admin/communication?kind=announcement&id=${encodeURIComponent(deleteAnnTarget.id)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      toast.success("Announcement deleted");
      setDeleteAnnTarget(null);
      await loadData();
    }
  };

  const notifCols: DataTableColumn<NotificationRow>[] = [
    {
      key: "title",
      header: "Title",
      render: (r) => (
        <div className="max-w-xs">
          <p className="truncate font-semibold text-slate-900">{r.title}</p>
          <p className="truncate text-xs text-slate-500">{r.message}</p>
        </div>
      ),
    },
    { key: "type", header: "Type", render: (r) => <span className="capitalize text-xs font-medium">{r.type}</span> },
    { key: "audience", header: "Audience", render: (r) => <span className="capitalize text-xs">{r.target_audience.replace(/_/g, " ")}</span> },
    { key: "channel", header: "Channel", render: (r) => <span className="uppercase text-xs font-medium">{r.delivery_channel}</span> },
    { key: "date", header: "Date", render: (r) => <span className="text-xs text-slate-600">{formatDate(r.schedule_date || r.created_at)}</span> },
    { key: "status", header: "Status", render: (r) => <AdminStatusBadge status={r.status === "sent" ? "approved" : r.status === "scheduled" ? "pending" : "draft"} label={r.status} /> },
  ];

  const sentCount = notifications.filter((n) => n.status === "sent").length;
  const schedNotifCount = notifications.filter((n) => n.status === "scheduled").length;
  const draftNotifCount = notifications.filter((n) => n.status === "draft").length;

  const pubAnnCount = announcements.filter((a) => a.status === "published").length;
  const draftAnnCount = announcements.filter((a) => a.status === "draft").length;
  const schedAnnCount = announcements.filter((a) => a.status === "scheduled").length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Communication Center
          </h2>
          <p className="text-xs text-slate-500">
            Send targeted notifications and manage platform announcements.
          </p>
        </div>

        {activeTab === "announcements" && (
          <button
            type="button"
            onClick={openCreateAnn}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#06B6D4] via-[#2563EB] to-[#6366F1] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95"
          >
            <Plus className="h-4 w-4" /> Create Announcement
          </button>
        )}
      </div>

      {/* Horizontal Two-Tab Bar */}
      <div
        role="tablist"
        aria-label="Communication sections"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm"
      >
        {(
          [
            { key: "notifications", label: "Notifications", icon: Bell, count: notifications.length },
            { key: "announcements", label: "Announcements", icon: Megaphone, count: announcements.length },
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
                  active ? "bg-white/25 text-white" : "bg-slate-200/80 text-slate-700"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* ======================= TAB 1: NOTIFICATIONS ======================= */}
      {activeTab === "notifications" && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Total Notifications" value={notifications.length} tone="primary" icon={<Bell className="h-5 w-5" />} />
            <KpiCard label="Sent" value={sentCount} tone="success" icon={<Send className="h-5 w-5" />} />
            <KpiCard label="Scheduled" value={schedNotifCount} tone="warning" icon={<Clock className="h-5 w-5" />} />
            <KpiCard label="Drafts" value={draftNotifCount} tone="default" icon={<FileText className="h-5 w-5" />} />
          </div>

          {/* Composer + Live Preview */}
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
              <h3 className="text-sm font-semibold text-slate-900">
                Notification Composer
              </h3>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Title</label>
                  <input
                    type="text"
                    value={notifForm.title}
                    onChange={(e) => setNotifForm((f) => ({ ...f, title: e.target.value }))}
                    placeholder="e.g., Scheduled Maintenance Tonight"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Message</label>
                  <textarea
                    rows={4}
                    value={notifForm.message}
                    onChange={(e) => setNotifForm((f) => ({ ...f, message: e.target.value }))}
                    placeholder="Write your message to restaurant owners..."
                    className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Notification Type</label>
                    <select
                      value={notifForm.type}
                      onChange={(e) => setNotifForm((f) => ({ ...f, type: e.target.value as typeof f.type }))}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    >
                      <option value="info">Info</option>
                      <option value="warning">Warning</option>
                      <option value="promotion">Promotion</option>
                      <option value="system">System</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Target Audience</label>
                    <select
                      value={notifForm.targetAudience}
                      onChange={(e) => setNotifForm((f) => ({ ...f, targetAudience: e.target.value as typeof f.targetAudience }))}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    >
                      <option value="all_owners">All Restaurant Owners</option>
                      <option value="selected_owners">Selected Owners</option>
                      <option value="selected_restaurants">Selected Restaurants</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Delivery Channel</label>
                    <select
                      value={notifForm.deliveryChannel}
                      onChange={(e) => setNotifForm((f) => ({ ...f, deliveryChannel: e.target.value as typeof f.deliveryChannel }))}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    >
                      <option value="email">Email</option>
                      <option value="in_app">In-App</option>
                      <option value="sms">SMS</option>
                      <option value="all">All Channels</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Schedule Date (optional)</label>
                    <input
                      type="date"
                      value={notifForm.scheduleDate}
                      onChange={(e) => setNotifForm((f) => ({ ...f, scheduleDate: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={sendingNotif}
                  onClick={() => submitNotification("draft")}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={sendingNotif}
                  onClick={() => submitNotification("scheduled")}
                  className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-600"
                >
                  Schedule
                </button>
                <button
                  type="button"
                  disabled={sendingNotif}
                  onClick={() => submitNotification("sent")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#06B6D4] via-[#2563EB] to-[#6366F1] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95"
                >
                  <Send className="h-3.5 w-3.5" /> Send Now
                </button>
              </div>
            </div>

            {/* Live Preview Card */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
              <h3 className="mb-3 text-sm font-semibold text-slate-900">Live Preview</h3>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-blue-700">
                    {notifForm.type}
                  </span>
                  <span className="text-[10px] font-medium uppercase text-slate-400">
                    {notifForm.deliveryChannel}
                  </span>
                </div>
                <p className="text-base font-bold text-slate-900">
                  {notifForm.title || "Your notification title appears here"}
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                  {notifForm.message || "Start typing a message to preview how it looks to restaurant owners."}
                </p>
                <p className="mt-4 border-t border-slate-200 pt-2.5 text-[11px] text-slate-400">
                  Audience: {notifForm.targetAudience.replace(/_/g, " ")}
                  {notifForm.scheduleDate ? ` • Scheduled for ${notifForm.scheduleDate}` : ""}
                </p>
              </div>
            </div>
          </div>

          <DataTable
            columns={notifCols}
            data={notifications}
            rowKey={(n) => n.id}
            loading={loading}
            emptyState={
              <EmptyState
                icon={<Bell className="h-6 w-6" />}
                title="No notifications yet"
                description="Use the composer above to draft, schedule, or send your first notification."
              />
            }
          />
        </div>
      )}

      {/* ======================= TAB 2: ANNOUNCEMENTS ======================= */}
      {activeTab === "announcements" && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Total Announcements" value={announcements.length} tone="primary" icon={<Megaphone className="h-5 w-5" />} />
            <KpiCard label="Published" value={pubAnnCount} tone="success" icon={<CheckCircle2 className="h-5 w-5" />} />
            <KpiCard label="Drafts" value={draftAnnCount} tone="default" icon={<FileText className="h-5 w-5" />} />
            <KpiCard label="Scheduled" value={schedAnnCount} tone="warning" icon={<Clock className="h-5 w-5" />} />
          </div>

          {loading ? (
            <LoadingSkeleton rows={4} />
          ) : announcements.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 shadow-sm">
              <EmptyState
                icon={<Megaphone className="h-8 w-8" />}
                title="No announcements yet"
                description="Create your first platform announcement to inform restaurant owners."
                action={
                  <button
                    type="button"
                    onClick={openCreateAnn}
                    className="rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Create Announcement
                  </button>
                }
              />
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {announcements.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-700">
                        {a.category}
                      </span>
                      <AdminStatusBadge status={a.status} />
                    </div>
                    <h3 className="mt-3 text-base font-bold text-slate-900">{a.title}</h3>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                      {a.description || a.content || "No description provided."}
                    </p>
                    <p className="mt-3 text-[11px] text-slate-400">
                      Audience: {a.audience} • Publish: {formatDate(a.publish_date)}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => setPreviewAnn(a)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="h-3 w-3" /> Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditAnn(a)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Edit3 className="h-3 w-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => togglePublishAnn(a)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                        a.status === "published"
                          ? "bg-amber-50 text-amber-700 hover:bg-amber-100"
                          : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      }`}
                    >
                      {a.status === "published" ? (
                        <><EyeOff className="h-3 w-3" /> Unpublish</>
                      ) : (
                        <><CheckCircle2 className="h-3 w-3" /> Publish</>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteAnnTarget(a)}
                      className="ml-auto rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                      aria-label="Delete announcement"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Announcement Dialog */}
      <ConfirmDialog
        open={annModalOpen}
        title={editingAnn ? "Edit Announcement" : "Create Announcement"}
        description="Fill in the details for your platform announcement."
        confirmLabel={editingAnn ? "Save Changes" : "Create"}
        loading={savingAnn}
        onConfirm={saveAnnouncement}
        onCancel={() => setAnnModalOpen(false)}
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Title</label>
            <input
              type="text"
              value={annForm.title}
              onChange={(e) => setAnnForm((f) => ({ ...f, title: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Short Description</label>
            <input
              type="text"
              value={annForm.description}
              onChange={(e) => setAnnForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Content</label>
            <textarea
              rows={4}
              value={annForm.content}
              onChange={(e) => setAnnForm((f) => ({ ...f, content: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 p-2.5 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Category</label>
              <input
                type="text"
                value={annForm.category}
                onChange={(e) => setAnnForm((f) => ({ ...f, category: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Audience</label>
              <input
                type="text"
                value={annForm.audience}
                onChange={(e) => setAnnForm((f) => ({ ...f, audience: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Publish Date</label>
              <input
                type="date"
                value={annForm.publishDate}
                onChange={(e) => setAnnForm((f) => ({ ...f, publishDate: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Expiry Date</label>
              <input
                type="date"
                value={annForm.expiryDate}
                onChange={(e) => setAnnForm((f) => ({ ...f, expiryDate: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Status</label>
            <select
              value={annForm.status}
              onChange={(e) => setAnnForm((f) => ({ ...f, status: e.target.value as typeof f.status }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              <option value="draft">Draft</option>
              <option value="scheduled">Scheduled</option>
              <option value="published">Published</option>
            </select>
          </div>
        </div>
      </ConfirmDialog>

      {/* Preview Drawer */}
      <DetailDrawer
        open={Boolean(previewAnn)}
        title={previewAnn?.title || "Announcement Preview"}
        subtitle={previewAnn ? `${previewAnn.category} • ${previewAnn.audience}` : undefined}
        onClose={() => setPreviewAnn(null)}
      >
        {previewAnn && (
          <div className="space-y-4">
            <AdminStatusBadge status={previewAnn.status} />
            {previewAnn.description && (
              <p className="text-sm font-medium text-slate-700">{previewAnn.description}</p>
            )}
            <div className="whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">
              {previewAnn.content || "No body content."}
            </div>
            <p className="text-xs text-slate-500">
              Publish: {formatDate(previewAnn.publish_date)} • Expiry: {formatDate(previewAnn.expiry_date)}
            </p>
          </div>
        )}
      </DetailDrawer>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteAnnTarget)}
        title="Delete Announcement"
        description={`Are you sure you want to delete "${deleteAnnTarget?.title}"? This cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={confirmDeleteAnn}
        onCancel={() => setDeleteAnnTarget(null)}
      />
    </div>
  );
}
