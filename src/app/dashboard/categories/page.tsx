"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  FolderKanban,
  Pencil,
  Plus,
  Trash2,
  Check,
  X,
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
import type { CategoryRecord, ItemRecord, MenuRecord } from "@/types/menu";

export default function CategoriesPage() {
  const { selectedRestaurant, selectedRestaurantId, notify, notifyError } = useOwner();
  const [menus, setMenus] = useState<MenuRecord[]>([]);
  const [menuId, setMenuId] = useState("");
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [items, setItems] = useState<ItemRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<CategoryRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!selectedRestaurantId) {
      setMenus([]);
      setMenuId("");
      return;
    }
    fetch(`/api/restaurants/${selectedRestaurantId}/menus`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const list: MenuRecord[] = d?.menus || [];
        setMenus(list);
        setMenuId((prev) =>
          prev && list.some((m) => m.id === prev) ? prev : list[0]?.id || ""
        );
      })
      .catch(() => {});
  }, [selectedRestaurantId]);

  const loadMenuDetail = useCallback(async () => {
    if (!menuId) {
      setCategories([]);
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/menus/${menuId}`);
      if (res.ok) {
        const data = await res.json();
        setCategories(data.categories || []);
        setItems(data.items || []);
      }
    } finally {
      setLoading(false);
    }
  }, [menuId]);

  useEffect(() => {
    loadMenuDetail();
  }, [loadMenuDetail]);

  const itemCountFor = (catId: string) =>
    items.filter((i) => i.category_id === catId).length;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!menuId || !newName.trim()) return;
    setAdding(true);
    try {
      const res = await fetch(`/api/menus/${menuId}/categories`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName.trim() }),
      });
      if (res.ok) {
        setNewName("");
        notify("Category added.");
        await loadMenuDetail();
      } else {
        const d = await res.json().catch(() => ({}));
        notifyError(d.error || "Could not add category.");
      }
    } finally {
      setAdding(false);
    }
  };

  const handleRename = async (id: string) => {
    if (!editDraft.trim()) return;
    const res = await fetch(`/api/categories/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: editDraft.trim() }),
    });
    if (res.ok) {
      setEditingId(null);
      notify("Category updated.");
      await loadMenuDetail();
    } else {
      notifyError("Failed to rename category.");
    }
  };

  const handleToggleEnabled = async (cat: CategoryRecord) => {
    const currentlyEnabled = cat.is_enabled !== 0 && cat.is_enabled !== false;
    const res = await fetch(`/api/categories/${cat.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_enabled: !currentlyEnabled }),
    });
    if (res.ok) {
      notify(currentlyEnabled ? "Category hidden from public menu." : "Category enabled.");
      await loadMenuDetail();
    } else {
      notifyError("Failed to toggle category.");
    }
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= categories.length) return;
    const next = [...categories];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setCategories(next);
    const res = await fetch("/api/reorder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "categories",
        orderedIds: next.map((c) => c.id),
      }),
    });
    if (!res.ok) {
      notifyError("Failed to reorder categories.");
      await loadMenuDetail();
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/categories/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        notify("Category deleted.");
        setDeleteTarget(null);
        await loadMenuDetail();
      } else {
        notifyError("Failed to delete category.");
      }
    } finally {
      setDeleting(false);
    }
  };

  const deleteCount = deleteTarget ? itemCountFor(deleteTarget.id) : 0;

  return (
    <OwnerShell
      breadcrumb={[{ label: "Menu Management" }, { label: "Categories" }]}
    >
      <PageHeader
        title="Categories"
        subtitle={
          selectedRestaurant
            ? `Organize, reorder, and toggle visibility of categories for ${selectedRestaurant.name}.`
            : "Organize menu sections and display order."
        }
        actions={
          menus.length > 0 ? (
            <select
              value={menuId}
              onChange={(e) => setMenuId(e.target.value)}
              aria-label="Select menu"
              className="rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-bold text-stone-800"
            >
              {menus.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.status})
                </option>
              ))}
            </select>
          ) : null
        }
      />

      {!selectedRestaurantId ? (
        <RestaurantContextRequired featureName="Categories" />
      ) : menus.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-6 w-6" />}
          title="No menus found"
          description="Create a menu first under All Menus before adding categories."
        />
      ) : (
        <div className="space-y-5">
          {/* Add Category Form */}
          <form
            onSubmit={handleAdd}
            className="flex flex-wrap items-center gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
          >
            <input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="New category name (e.g. Starters, Wood-Fired Pizzas, Drinks)"
              className="min-w-[240px] flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-sm outline-none focus:border-brand-500 focus:bg-white"
            />
            <button
              type="submit"
              disabled={adding || !newName.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" /> Add Category
            </button>
          </form>

          {loading ? (
            <LoadingSkeleton rows={4} />
          ) : categories.length === 0 ? (
            <EmptyState
              icon={<FolderKanban className="h-6 w-6" />}
              title="No categories yet"
              description="Add your first category above to organize dishes."
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
              <div className="divide-y divide-stone-100">
                {categories.map((cat, idx) => {
                  const enabled =
                    cat.is_enabled !== 0 && cat.is_enabled !== false;
                  const count = itemCountFor(cat.id);
                  return (
                    <div
                      key={cat.id}
                      className={`flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition ${
                        enabled ? "bg-white" : "bg-stone-50 opacity-75"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-xs font-bold text-stone-500 tabular-nums">
                          {idx + 1}
                        </span>
                        {editingId === cat.id ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              value={editDraft}
                              onChange={(e) => setEditDraft(e.target.value)}
                              className="rounded-xl border border-brand-400 px-3 py-1 text-sm font-bold outline-none"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() => handleRename(cat.id)}
                              className="rounded-lg bg-emerald-600 p-1.5 text-white"
                              title="Save"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="rounded-lg border border-stone-200 p-1.5 text-stone-500"
                              title="Cancel"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-stone-900">
                              {cat.name}
                            </p>
                            <p className="text-[11px] text-stone-500">
                              {count} item{count === 1 ? "" : "s"} ·{" "}
                              {enabled ? "Visible on menu" : "Hidden"}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMove(idx, -1)}
                          aria-label="Move up"
                          className="rounded-lg border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-100 disabled:opacity-40"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === categories.length - 1}
                          onClick={() => handleMove(idx, 1)}
                          aria-label="Move down"
                          className="rounded-lg border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-100 disabled:opacity-40"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleEnabled(cat)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold ${
                            enabled
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-stone-200 bg-stone-100 text-stone-600"
                          }`}
                        >
                          {enabled ? (
                            <>
                              <Eye className="h-3 w-3" /> Visible
                            </>
                          ) : (
                            <>
                              <EyeOff className="h-3 w-3" /> Hidden
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(cat.id);
                            setEditDraft(cat.name);
                          }}
                          aria-label="Rename category"
                          className="rounded-lg border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-100"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(cat)}
                          aria-label="Delete category"
                          className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Category?"
        message={
          deleteCount > 0
            ? `"${deleteTarget?.name}" contains ${deleteCount} menu item${deleteCount === 1 ? "" : "s"}. Deleting this category will permanently remove all items inside it.`
            : `Are you sure you want to delete the empty category "${deleteTarget?.name}"?`
        }
        confirmLabel="Delete Category"
        destructive
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </OwnerShell>
  );
}
