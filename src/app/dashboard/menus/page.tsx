"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  BookOpen,
  ExternalLink,
  Trash2,
  X,
  Lock,
  Utensils,
  FileSpreadsheet,
} from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { useOwner } from "@/components/owner/OwnerContext";
import {
  ConfirmDialog,
  EmptyState,
  LoadingSkeleton,
  PageHeader,
  RestaurantContextRequired,
} from "@/components/owner/ui";
import { StatusBadge } from "@/components/StatusBadge";
import { menuUrl } from "@/lib/url-mask";
import type { MenuRecord, TemplateRecord, ThemeSettings } from "@/types/menu";

interface MenuWithCounts extends MenuRecord {
  category_count?: number;
  item_count?: number;
}

export default function AllMenusPage() {
  const router = useRouter();
  const { selectedRestaurant, selectedRestaurantId, notify, notifyError } = useOwner();
  const [menus, setMenus] = useState<MenuWithCounts[]>([]);
  const [templates, setTemplates] = useState<
    Array<TemplateRecord & { settings: ThemeSettings }>
  >([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">("all");

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [createMode, setCreateMode] = useState<"manual" | "csv" | "template">("manual");
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [creating, setCreating] = useState(false);

  // Action targets
  const [deleteTarget, setDeleteTarget] = useState<MenuWithCounts | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadMenus = useCallback(async () => {
    if (!selectedRestaurantId) {
      setMenus([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/restaurants/${selectedRestaurantId}/menus`);
      if (res.ok) {
        const data = await res.json();
        setMenus(data.menus || []);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedRestaurantId]);

  useEffect(() => {
    loadMenus();
  }, [loadMenus]);

  useEffect(() => {
    fetch("/api/templates")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.templates) setTemplates(d.templates);
      })
      .catch(() => {});
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menus.filter((m) => {
      if (q && !m.name.toLowerCase().includes(q)) return false;
      if (statusFilter !== "all" && m.status !== statusFilter) return false;
      return true;
    });
  }, [menus, search, statusFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRestaurantId || !newName.trim()) return;
    setCreating(true);
    try {
      const res = await fetch(`/api/restaurants/${selectedRestaurantId}/menus`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          mode: createMode,
          templateId: selectedTemplateId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notifyError(data.error || "Could not create menu.");
      } else {
        setCreateOpen(false);
        setNewName("");
        setSelectedTemplateId("");
        notify("Menu created.");
        if (createMode === "csv") {
          router.push("/dashboard/import");
        } else {
          router.push(menuUrl(data.menu.id));
        }
      }
    } finally {
      setCreating(false);
    }
  };

  const togglePublish = async (m: MenuWithCounts) => {
    setBusyId(m.id);
    try {
      const endpoint =
        m.status === "published"
          ? `/api/menus/${m.id}/unpublish`
          : `/api/menus/${m.id}/publish`;
      const res = await fetch(endpoint, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        notifyError(data.error || "Action failed.");
      } else {
        notify(m.status === "published" ? "Menu moved to draft." : "Menu published live!");
        await loadMenus();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      const res = await fetch(`/api/menus/${deleteTarget.id}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        notifyError(d.error || "Failed to delete menu.");
      } else {
        notify("Menu deleted.");
        setDeleteTarget(null);
        await loadMenus();
      }
    } finally {
      setBusyId(null);
    }
  };

  const isApproved = selectedRestaurant?.status === "approved";

  return (
    <OwnerShell
      breadcrumb={[{ label: "Menu Management" }, { label: "All Menus" }]}
    >
      <PageHeader
        title="All Menus"
        subtitle={
          selectedRestaurant
            ? `Managing menus for ${selectedRestaurant.name}.`
            : "Create, edit, publish, and organize digital menus."
        }
        actions={
          selectedRestaurant && isApproved ? (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700"
            >
              <Plus className="h-4 w-4" /> Create Menu
            </button>
          ) : null
        }
      />

      {!selectedRestaurantId ? (
        <RestaurantContextRequired featureName="All Menus" />
      ) : !isApproved ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
          <div className="flex items-center gap-2 font-bold">
            <Lock className="h-4 w-4" /> Menus Locked Until Restaurant Approval
          </div>
          <p className="mt-1 text-xs">
            <strong>{selectedRestaurant?.name}</strong> is currently{" "}
            <strong className="capitalize">
              {selectedRestaurant?.status.replace("_", " ")}
            </strong>
            . Menu creation unlocks automatically once an admin approves this
            restaurant.
          </p>
        </div>
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 shadow-sm">
            <div className="relative min-w-[200px] flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search menus..."
                className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-brand-500 focus:bg-white"
              />
            </div>
            <div className="flex items-center gap-1.5">
              {(["all", "published", "draft"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold capitalize transition ${
                    statusFilter === st
                      ? "bg-stone-900 text-white"
                      : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <LoadingSkeleton rows={3} />
          ) : menus.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="h-6 w-6" />}
              title="No menus yet"
              description="Create your first menu manually, from a starter template, or by importing a CSV/Excel file."
              action={
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-700"
                >
                  <Plus className="h-4 w-4" /> Create Menu
                </button>
              }
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={<Search className="h-6 w-6" />}
              title="No menus match your filter"
              description="Clear the search box or switch status filter."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-base font-extrabold text-stone-900">
                        {m.name}
                      </h2>
                      <StatusBadge status={m.status} />
                    </div>
                    <p className="mt-1 text-xs text-stone-500">
                      {m.category_count ?? 0} categories · {m.item_count ?? 0} items
                    </p>
                    <p className="mt-1 text-[11px] text-stone-400">
                      Updated {new Date(m.updated_at).toLocaleString()}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3.5">
                    <Link
                      href={menuUrl(m.id)}
                      className="inline-flex flex-1 items-center justify-center rounded-xl bg-stone-900 px-3 py-2 text-xs font-bold text-white hover:bg-stone-800"
                    >
                      Open Builder
                    </Link>
                    <button
                      type="button"
                      disabled={busyId === m.id}
                      onClick={() => togglePublish(m)}
                      className={`rounded-xl border px-3 py-2 text-xs font-bold disabled:opacity-60 ${
                        m.status === "published"
                          ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                          : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                      }`}
                    >
                      {m.status === "published" ? "Unpublish" : "Publish"}
                    </button>
                    {m.status === "published" && selectedRestaurant && (
                      <Link
                        href={`/m/${selectedRestaurant.slug}?menu=${m.id}`}
                        target="_blank"
                        className="rounded-xl border border-stone-200 p-2 text-stone-600 hover:bg-stone-100"
                        title="Preview live menu"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(m)}
                      className="rounded-xl border border-red-200 p-2 text-red-600 hover:bg-red-50"
                      title="Delete menu"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Create Menu Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onClick={() => setCreateOpen(false)}
        >
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-stone-900">
                  Create New Menu
                </h2>
                <p className="text-xs text-stone-500">
                  For {selectedRestaurant?.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-xl p-1.5 text-stone-400 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-700">
                  Menu Name *
                </label>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. All Day Dining, Brunch Menu"
                  className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700">
                  Starting Mode
                </label>
                <div className="mt-2 grid gap-2.5 sm:grid-cols-3">
                  {[
                    { id: "manual", label: "Manual", desc: "Start empty", icon: Utensils },
                    { id: "template", label: "Starter Sample", desc: "2 categories", icon: BookOpen },
                    { id: "csv", label: "CSV / Excel", desc: "Import file", icon: FileSpreadsheet },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCreateMode(opt.id as "manual" | "csv" | "template")}
                      className={`rounded-2xl border p-3 text-left transition ${
                        createMode === opt.id
                          ? "border-brand-600 bg-brand-50/50"
                          : "border-stone-200 hover:bg-stone-50"
                      }`}
                    >
                      <opt.icon className="h-4 w-4 text-brand-600" />
                      <p className="mt-1.5 text-xs font-bold text-stone-900">{opt.label}</p>
                      <p className="text-[11px] text-stone-500">{opt.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {templates.length > 0 && (
                <div>
                  <label className="block text-xs font-bold text-stone-700">
                    Menu Theme (optional)
                  </label>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {templates.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelectedTemplateId(t.id)}
                        className={`flex items-center justify-between rounded-xl border p-3 text-left text-xs ${
                          selectedTemplateId === t.id
                            ? "border-brand-600 bg-brand-50/50"
                            : "border-stone-200 hover:bg-stone-50"
                        }`}
                      >
                        <div>
                          <p className="font-bold text-stone-900">{t.name}</p>
                          <p className="text-[10px] text-stone-500">{t.category_tag}</p>
                        </div>
                        <div className="flex gap-1">
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-black/10"
                            style={{ backgroundColor: t.settings.primaryColor }}
                          />
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-black/10"
                            style={{ backgroundColor: t.settings.backgroundColor }}
                          />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-bold text-stone-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating || !newName.trim()}
                className="rounded-xl bg-brand-600 px-5 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {creating ? "Creating..." : "Create Menu"}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Menu?"
        message={`This will permanently delete "${deleteTarget?.name}" along with all its categories, items, and linked QR codes.`}
        confirmLabel="Delete Menu"
        destructive
        loading={busyId === deleteTarget?.id}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </OwnerShell>
  );
}
