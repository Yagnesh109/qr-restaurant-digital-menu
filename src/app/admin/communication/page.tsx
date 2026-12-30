"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bell,
  Send,
  Clock,
  FileText,
  Search,
  Check,
  X,
  Edit3,
  Trash2,
} from "lucide-react";
import {
  AdminStatusBadge,
  DataTable,
  EmptyState,
  KpiCard,
  useToast,
  type DataTableColumn,
} from "@/components/admin/AdminUI";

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

interface RestaurantOption {
  id: string;
  name: string;
  slug: string;
  owner_id: string;
  owner_name: string;
  owner_email: string;
}

function formatDate(d: string | null): string {
  if (!d) return "—";
  const parsed = new Date(d);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export default function CommunicationPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [restaurants, setRestaurants] = useState<RestaurantOption[]>([]);

  const [notifForm, setNotifForm] = useState({
    title: "",
    message: "",
    type: "info" as "info" | "warning" | "promotion" | "system",
    targetAudience: "all_restaurants" as "all_restaurants" | "selected_restaurant",
    restaurantId: "",
    deliveryChannel: "in_app" as const,
    scheduleDate: "",
  });
  const [restaurantSearch, setRestaurantSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sendingNotif, setSendingNotif] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/communication");
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
        setRestaurants(data.restaurants || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedRestaurant = useMemo(
    () => restaurants.find((r) => r.id === notifForm.restaurantId) || null,
    [restaurants, notifForm.restaurantId]
  );

  const filteredRestaurants = useMemo(() => {
    const q = restaurantSearch.trim().toLowerCase();
    if (!q) return restaurants.slice(0, 8);
    return restaurants
      .filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.slug.toLowerCase().includes(q) ||
          r.owner_name.toLowerCase().includes(q) ||
          r.owner_email.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [restaurants, restaurantSearch]);

  const resetComposer = () => {
    setEditingId(null);
    setNotifForm({
      title: "",
      message: "",
      type: "info",
      targetAudience: "all_restaurants",
      restaurantId: "",
      deliveryChannel: "in_app",
      scheduleDate: "",
    });
    setRestaurantSearch("");
  };

  const openNotificationInComposer = (row: NotificationRow) => {
    let audience: "all_restaurants" | "selected_restaurant" = "all_restaurants";
    let matchedRestaurantId = "";
    if (row.target_audience.startsWith("restaurant: ")) {
      const targetName = row.target_audience.replace(/^restaurant:\s*/i, "").trim().toLowerCase();
      const found = restaurants.find((r) => r.name.toLowerCase() === targetName);
      if (found) {
        audience = "selected_restaurant";
        matchedRestaurantId = found.id;
      }
    }
    setEditingId(row.id);
    setNotifForm({
      title: row.title,
      message: row.message,
      type: (["info", "warning", "promotion", "system"].includes(row.type)
        ? row.type
        : "info") as "info" | "warning" | "promotion" | "system",
      targetAudience: audience,
      restaurantId: matchedRestaurantId,
      deliveryChannel: "in_app",
      scheduleDate: row.schedule_date || "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteNotification = async (id: string) => {
    const res = await fetch(`/api/admin/communication?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      toast.error("Failed to delete notification");
      return;
    }
    if (editingId === id) {
      resetComposer();
    }
    toast.success("Notification deleted");
    await loadData();
  };

  const submitNotification = async (status: "draft" | "scheduled" | "sent") => {
    if (notifForm.title.trim().length < 2 || notifForm.message.trim().length < 2) {
      toast.warning("Missing fields", "Please enter both a title and message.");
      return;
    }
    if (notifForm.targetAudience === "selected_restaurant" && !notifForm.restaurantId) {
      toast.warning("Restaurant required", "Please search and select a specific restaurant.");
      return;
    }
    if (status === "scheduled" && !notifForm.scheduleDate) {
      toast.warning("Schedule date required", "Please choose a schedule date.");
      return;
    }
    setSendingNotif(true);
    try {
      const isEditing = Boolean(editingId);
      const res = await fetch("/api/admin/communication", {
        method: isEditing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isEditing ? { id: editingId } : { kind: "notification" }),
          title: notifForm.title,
          message: notifForm.message,
          type: notifForm.type,
          targetAudience: notifForm.targetAudience,
          restaurantId:
            notifForm.targetAudience === "selected_restaurant"
              ? notifForm.restaurantId
              : null,
          deliveryChannel: "in_app",
          scheduleDate: notifForm.scheduleDate || null,
          status,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        toast.error(err?.error || "Failed to save notification");
        return;
      }
      toast.success(
        status === "sent"
          ? "Notification sent to restaurant owner(s)"
          : status === "scheduled"
            ? "Notification scheduled"
            : isEditing
              ? "Draft updated"
              : "Draft saved"
      );
      resetComposer();
      await loadData();
    } finally {
      setSendingNotif(false);
    }
  };

  const notifCols: DataTableColumn<NotificationRow>[] = [
    {
      key: "title",
      header: "Notification",
      render: (r) => (
        <div className="max-w-[280px]">
          <p className="truncate font-semibold text-slate-900">{r.title}</p>
          <p className="truncate text-xs text-slate-500">{r.message}</p>
        </div>
      ),
    },
    {
      key: "type",
      header: "Type",
      render: (r) => <AdminStatusBadge status="info" label={r.type} />,
    },
    {
      key: "audience",
      header: "Audience",
      render: (r) => (
        <span className="capitalize text-xs">
          {r.target_audience.replace(/_/g, " ")}
        </span>
      ),
    },
    {
      key: "channel",
      header: "Channel",
      render: (r) => (
        <span className="uppercase text-xs font-medium">
          {r.delivery_channel === "in_app" ? "In-App" : r.delivery_channel}
        </span>
      ),
    },
    {
      key: "date",
      header: "Date",
      render: (r) => (
        <span className="text-xs text-slate-600">
          {formatDate(r.schedule_date || r.created_at)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <AdminStatusBadge
          status={r.status === "sent" ? "approved" : r.status === "scheduled" ? "pending" : "draft"}
          label={r.status}
        />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (r) => (
        <div className="flex items-center justify-end gap-1.5">
          {r.status !== "sent" && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openNotificationInComposer(r);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Edit3 className="h-3.5 w-3.5" /> Open
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              deleteNotification(r.id);
            }}
            aria-label="Delete notification"
            className="inline-flex items-center rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  const sentCount = notifications.filter((n) => n.status === "sent").length;
  const schedNotifCount = notifications.filter((n) => n.status === "scheduled").length;
  const draftNotifCount = notifications.filter((n) => n.status === "draft").length;

  const previewAudienceText =
    notifForm.targetAudience === "selected_restaurant"
      ? selectedRestaurant
        ? `${selectedRestaurant.name} (${selectedRestaurant.owner_email})`
        : "specific restaurant (not selected)"
      : "all restaurants";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Communication Center
          </h2>
          <p className="text-xs text-slate-500">
            Send in-app notifications and updates directly to restaurant owners.
          </p>
        </div>
      </div>

      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label="Total Notifications"
            value={notifications.length}
            tone="primary"
            icon={<Bell className="h-5 w-5" />}
          />
          <KpiCard
            label="Sent"
            value={sentCount}
            tone="success"
            icon={<Send className="h-5 w-5" />}
          />
          <KpiCard
            label="Scheduled"
            value={schedNotifCount}
            tone="warning"
            icon={<Clock className="h-5 w-5" />}
          />
          <KpiCard
            label="Drafts"
            value={draftNotifCount}
            tone="default"
            icon={<FileText className="h-5 w-5" />}
          />
        </div>

        {/* Composer + Live Preview */}
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                {editingId ? "Edit Draft Notification" : "Notification Composer"}
              </h3>
              {editingId && (
                <button
                  type="button"
                  onClick={resetComposer}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <X className="h-3.5 w-3.5" /> Cancel Edit
                </button>
              )}
            </div>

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
                  placeholder="Write your update or announcement to restaurant owners..."
                  className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Notification Type</label>
                  <select
                    value={notifForm.type}
                    onChange={(e) =>
                      setNotifForm((f) => ({ ...f, type: e.target.value as typeof f.type }))
                    }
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
                    onChange={(e) =>
                      setNotifForm((f) => ({
                        ...f,
                        targetAudience: e.target.value as typeof f.targetAudience,
                        restaurantId:
                          e.target.value === "all_restaurants" ? "" : f.restaurantId,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    <option value="all_restaurants">All Restaurants</option>
                    <option value="selected_restaurant">Specific Restaurant</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Delivery Channel</label>
                  <select
                    value={notifForm.deliveryChannel}
                    disabled
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 focus:outline-none"
                  >
                    <option value="in_app">In-App</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Schedule Date (optional)
                  </label>
                  <input
                    type="date"
                    value={notifForm.scheduleDate}
                    onChange={(e) =>
                      setNotifForm((f) => ({ ...f, scheduleDate: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {notifForm.targetAudience === "selected_restaurant" && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
                  <label className="block font-semibold text-slate-700">
                    Search & Select Restaurant
                  </label>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={restaurantSearch}
                      onChange={(e) => setRestaurantSearch(e.target.value)}
                      placeholder="Search by restaurant name, slug, or owner email..."
                      className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>

                  {selectedRestaurant && (
                    <div className="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs">
                      <div>
                        <span className="font-semibold text-blue-900">
                          Selected: {selectedRestaurant.name}
                        </span>
                        <span className="ml-2 text-blue-700">
                          ({selectedRestaurant.owner_email})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setNotifForm((f) => ({ ...f, restaurantId: "" }))}
                        className="rounded p-0.5 text-blue-700 hover:bg-blue-100"
                        aria-label="Clear selected restaurant"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                    {filteredRestaurants.length === 0 ? (
                      <p className="px-3 py-2.5 text-xs text-slate-500">
                        No matching restaurants found.
                      </p>
                    ) : (
                      filteredRestaurants.map((r) => {
                        const isSelected = notifForm.restaurantId === r.id;
                        return (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() =>
                              setNotifForm((f) => ({ ...f, restaurantId: r.id }))
                            }
                            className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs transition ${
                              isSelected
                                ? "bg-blue-50 text-blue-900"
                                : "hover:bg-slate-50 text-slate-700"
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold">{r.name}</p>
                              <p className="truncate text-[11px] text-slate-500">
                                {r.owner_name} • {r.owner_email}
                              </p>
                            </div>
                            {isSelected && (
                              <Check className="h-4 w-4 shrink-0 text-blue-600" />
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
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
                  In-App
                </span>
              </div>
              <p className="text-base font-bold text-slate-900">
                {notifForm.title || "Your notification title appears here"}
              </p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                {notifForm.message ||
                  "Start typing a message to preview how it looks to restaurant owners."}
              </p>
              <p className="mt-4 border-t border-slate-200 pt-2.5 text-[11px] text-slate-400">
                Audience: {previewAudienceText}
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
          onRowClick={(r) => {
            if (r.status !== "sent") openNotificationInComposer(r);
          }}
          emptyState={
            <EmptyState
              icon={<Bell className="h-6 w-6" />}
              title="No notifications yet"
              description="Use the composer above to draft, schedule, or send your first notification."
            />
          }
        />
      </div>
    </div>
  );
}
