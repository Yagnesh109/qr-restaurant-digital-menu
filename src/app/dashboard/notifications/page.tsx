"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck, Circle } from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { useOwner } from "@/components/owner/OwnerContext";
import { EmptyState, LoadingSkeleton, PageHeader } from "@/components/owner/ui";
import type { NotificationRecord } from "@/types/menu";

export default function NotificationsPage() {
  const { refreshNotifications, notify } = useOwner();
  const [items, setItems] = useState<NotificationRecord[]>([]);
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = category !== "all" ? `?category=${category}` : "";
      const res = await fetch(`/api/notifications${qs}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.notifications || []);
      }
    } finally {
      setLoading(false);
    }
  }, [category]);

  useEffect(() => {
    load();
  }, [load]);

  const markAllRead = async () => {
    const res = await fetch("/api/notifications", { method: "PATCH" });
    if (res.ok) {
      notify("All notifications marked as read.");
      await load();
      await refreshNotifications();
    }
  };

  const toggleRead = async (n: NotificationRecord) => {
    const isRead = Boolean(n.is_read);
    const res = await fetch(`/api/notifications/${n.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_read: !isRead }),
    });
    if (res.ok) {
      await load();
      await refreshNotifications();
    }
  };

  const unreadCount = items.filter((n) => !n.is_read).length;

  return (
    <OwnerShell
      breadcrumb={[{ label: "Account" }, { label: "Notifications" }]}
    >
      <PageHeader
        title="Notifications"
        subtitle="Stay up to date with restaurant approvals, system alerts, and updates."
        actions={
          unreadCount > 0 ? (
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white hover:bg-stone-800"
            >
              <CheckCheck className="h-3.5 w-3.5" /> Mark All Read
            </button>
          ) : null
        }
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {["all", "approval", "order", "system"].map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCategory(c)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-bold capitalize ${
              category === c
                ? "bg-stone-900 text-white"
                : "border border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="No notifications"
          description="You are all caught up. Updates regarding your restaurants will appear here."
        />
      ) : (
        <div className="space-y-3">
          {items.map((n) => {
            const read = Boolean(n.is_read);
            return (
              <div
                key={n.id}
                className={`flex items-start justify-between gap-4 rounded-2xl border p-4 shadow-sm transition ${
                  read
                    ? "border-stone-200 bg-white"
                    : "border-brand-200 bg-brand-50/40"
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  {!read && (
                    <Circle className="mt-1 h-2.5 w-2.5 shrink-0 fill-brand-600 text-brand-600" />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-stone-900">{n.subject}</p>
                    <p className="mt-1 text-xs leading-relaxed text-stone-600">
                      {n.body}
                    </p>
                    <p className="mt-2 text-[10px] font-semibold uppercase text-stone-400">
                      {n.channel} · {n.category || "system"} ·{" "}
                      {new Date(n.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleRead(n)}
                  className="shrink-0 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-bold text-stone-600 hover:bg-stone-50"
                >
                  {read ? "Mark unread" : "Mark read"}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </OwnerShell>
  );
}
