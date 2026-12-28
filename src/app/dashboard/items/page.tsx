"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  UtensilsCrossed,
  Star,
  Pencil,
  Trash2,
  Upload,
} from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { useOwner } from "@/components/owner/OwnerContext";
import {
  ConfirmDialog,
  DetailDrawer,
  EmptyState,
  LoadingSkeleton,
  PageHeader,
  RestaurantContextRequired,
} from "@/components/owner/ui";
import { formatPrice } from "@/lib/currency";
import type {
  CategoryRecord,
  CurrencyCode,
  ItemRecord,
  MenuRecord,
} from "@/types/menu";

interface ItemFormState {
  categoryId: string;
  name: string;
  description: string;
  price: string;
  isVeg: boolean;
  isAvailable: boolean;
  isFeatured: boolean;
  imageUrl: string | null;
}

const EMPTY_FORM: ItemFormState = {
  categoryId: "",
  name: "",
  description: "",
  price: "",
  isVeg: true,
  isAvailable: true,
  isFeatured: false,
  imageUrl: null,
};

export default function MenuItemsPage() {
  const { selectedRestaurant, selectedRestaurantId, notify, notifyError } = useOwner();
  const [menus, setMenus] = useState<MenuRecord[]>([]);
  const [menuId, setMenuId] = useState("");
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [items, setItems] = useState<ItemRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [dietFilter, setDietFilter] = useState<"all" | "veg" | "nonveg">("all");
  const [availFilter, setAvailFilter] = useState<"all" | "available" | "unavailable">("all");

  // Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ItemRecord | null>(null);
  const [form, setForm] = useState<ItemFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ItemRecord | null>(null);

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

  const loadData = useCallback(async () => {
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
    loadData();
  }, [loadData]);

  const catName = (id: string) =>
    categories.find((c) => c.id === id)?.name || "Uncategorized";

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (q && !`${item.name} ${item.description}`.toLowerCase().includes(q)) {
        return false;
      }
      if (catFilter !== "all" && item.category_id !== catFilter) return false;
      if (dietFilter === "veg" && !item.is_veg) return false;
      if (dietFilter === "nonveg" && item.is_veg) return false;
      if (availFilter === "available" && !item.is_available) return false;
      if (availFilter === "unavailable" && item.is_available) return false;
      return true;
    });
  }, [items, search, catFilter, dietFilter, availFilter]);

  const openCreate = () => {
    setEditingItem(null);
    setForm({
      ...EMPTY_FORM,
      categoryId: categories[0]?.id || "",
    });
    setDrawerOpen(true);
  };

  const openEdit = (item: ItemRecord) => {
    setEditingItem(item);
    setForm({
      categoryId: item.category_id,
      name: item.name,
      description: item.description || "",
      price: (Number(item.price || 0) / 100).toFixed(2),
      isVeg: Boolean(item.is_veg),
      isAvailable: Boolean(item.is_available),
      isFeatured: Boolean(item.is_featured),
      imageUrl: item.image_url,
    });
    setDrawerOpen(true);
  };

  const handleImageUpload = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) notifyError(data.error || "Upload failed.");
      else setForm((prev) => ({ ...prev, imageUrl: data.url }));
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.categoryId || !form.name.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        price: form.price,
        is_veg: form.isVeg,
        is_available: form.isAvailable,
        is_featured: form.isFeatured,
        image_url: form.imageUrl,
        category_id: form.categoryId,
      };
      const res = editingItem
        ? await fetch(`/api/items/${editingItem.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch(`/api/categories/${form.categoryId}/items`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
      const data = await res.json();
      if (!res.ok) {
        notifyError(data.error || "Failed to save item.");
      } else {
        setDrawerOpen(false);
        notify(editingItem ? "Item updated." : "Item added.");
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  const quickToggle = async (
    item: ItemRecord,
    patch: { is_available?: boolean; is_featured?: boolean }
  ) => {
    const res = await fetch(`/api/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      await loadData();
    } else {
      notifyError("Failed to update item.");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const res = await fetch(`/api/items/${deleteTarget.id}`, { method: "DELETE" });
    if (res.ok) {
      notify("Item deleted.");
      setDeleteTarget(null);
      await loadData();
    } else {
      notifyError("Failed to delete item.");
    }
  };

  const currency = (selectedRestaurant?.currency || "INR") as CurrencyCode;

  return (
    <OwnerShell
      breadcrumb={[{ label: "Menu Management" }, { label: "Menu Items" }]}
    >
      <PageHeader
        title="Menu Items"
        subtitle="Search, filter, toggle availability, mark featured specials, and edit dishes."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {menus.length > 0 && (
              <select
                value={menuId}
                onChange={(e) => setMenuId(e.target.value)}
                aria-label="Select menu"
                className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-800"
              >
                {menus.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            )}
            {categories.length > 0 && (
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700"
              >
                <Plus className="h-4 w-4" /> Add Item
              </button>
            )}
          </div>
        }
      />

      {!selectedRestaurantId ? (
        <RestaurantContextRequired featureName="Menu Items" />
      ) : menus.length === 0 || categories.length === 0 ? (
        <EmptyState
          icon={<UtensilsCrossed className="h-6 w-6" />}
          title={menus.length === 0 ? "No menus found" : "No categories yet"}
          description="Create a menu and at least one category before adding items."
        />
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-2.5 rounded-2xl border border-stone-200 bg-white p-3.5 shadow-sm">
            <div className="relative min-w-[200px] flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search items..."
                className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-brand-500 focus:bg-white"
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={dietFilter}
              onChange={(e) => setDietFilter(e.target.value as "all" | "veg" | "nonveg")}
              className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700"
            >
              <option value="all">All Dietary</option>
              <option value="veg">Veg Only</option>
              <option value="nonveg">Non-Veg Only</option>
            </select>
            <select
              value={availFilter}
              onChange={(e) =>
                setAvailFilter(e.target.value as "all" | "available" | "unavailable")
              }
              className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700"
            >
              <option value="all">All Availability</option>
              <option value="available">Available</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </div>

          {loading ? (
            <LoadingSkeleton rows={5} />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={<UtensilsCrossed className="h-6 w-6" />}
              title="No menu items found"
              description="Add a dish or adjust your filters."
            />
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-sm">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead className="border-b border-stone-200 bg-stone-50 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  <tr>
                    <th className="px-4 py-3">Dish</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Dietary</th>
                    <th className="px-4 py-3">Price</th>
                    <th className="px-4 py-3">Featured</th>
                    <th className="px-4 py-3">Availability</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filtered.map((item) => {
                    const featured = Boolean(item.is_featured);
                    const available = Boolean(item.is_available);
                    return (
                      <tr key={item.id} className="hover:bg-stone-50/70">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            {item.image_url ? (
                              <img
                                src={item.image_url}
                                alt={item.name}
                                className="h-10 w-10 shrink-0 rounded-xl border border-stone-200 object-cover"
                              />
                            ) : (
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-400">
                                <UtensilsCrossed className="h-4 w-4" />
                              </div>
                            )}
                            <div className="min-w-0 max-w-xs">
                              <p className="truncate font-bold text-stone-900">
                                {item.name}
                              </p>
                              {item.description && (
                                <p className="truncate text-[11px] text-stone-500">
                                  {item.description}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-medium text-stone-700">
                          {catName(item.category_id)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                              item.is_veg
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : "border-red-200 bg-red-50 text-red-700"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                item.is_veg ? "bg-emerald-600" : "bg-red-600"
                              }`}
                            />
                            {item.is_veg ? "Veg" : "Non-Veg"}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-bold tabular-nums text-stone-900">
                          {formatPrice(item.price, currency)}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() =>
                              quickToggle(item, { is_featured: !featured })
                            }
                            aria-label="Toggle featured"
                            className={`rounded-lg p-1.5 transition ${
                              featured
                                ? "bg-amber-100 text-amber-600"
                                : "bg-stone-100 text-stone-400 hover:text-stone-600"
                            }`}
                          >
                            <Star
                              className={`h-3.5 w-3.5 ${featured ? "fill-amber-500" : ""}`}
                            />
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() =>
                              quickToggle(item, { is_available: !available })
                            }
                            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                              available
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : "border-stone-200 bg-stone-100 text-stone-500"
                            }`}
                          >
                            {available ? "In Stock" : "Unavailable"}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEdit(item)}
                              aria-label="Edit item"
                              className="rounded-lg border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-100"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              aria-label="Delete item"
                              className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <DetailDrawer
        open={drawerOpen}
        title={editingItem ? "Edit Menu Item" : "Add Menu Item"}
        subtitle={selectedRestaurant?.name}
        onClose={() => setDrawerOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-stone-700">
              Category *
            </label>
            <select
              required
              value={form.categoryId}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-stone-700">
              Item Name *
            </label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-stone-700">
              Description
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-stone-700">
              Price ({currency}) *
            </label>
            <input
              required
              type="number"
              step="0.01"
              min="0"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              placeholder="249.00"
              className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold text-stone-700">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.isVeg}
                onChange={(e) => setForm({ ...form, isVeg: e.target.checked })}
              />
              Vegetarian
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.isAvailable}
                onChange={(e) =>
                  setForm({ ...form, isAvailable: e.target.checked })
                }
              />
              Available
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) =>
                  setForm({ ...form, isFeatured: e.target.checked })
                }
              />
              Featured Special
            </label>
          </div>
          <div>
            <label className="block text-xs font-bold text-stone-700">
              Item Image
            </label>
            <div className="mt-1.5 flex items-center gap-3">
              {form.imageUrl && (
                <img
                  src={form.imageUrl}
                  alt="Item preview"
                  className="h-14 w-14 rounded-xl border border-stone-200 object-cover"
                />
              )}
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50">
                <Upload className="h-3.5 w-3.5" />
                {uploading ? "Uploading..." : form.imageUrl ? "Replace" : "Upload"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleImageUpload(f);
                  }}
                />
              </label>
              {form.imageUrl && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, imageUrl: null })}
                  className="text-xs font-semibold text-red-600"
                >
                  Remove
                </button>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-stone-100 pt-4">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-bold text-stone-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-brand-600 px-5 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {saving ? "Saving..." : editingItem ? "Save Changes" : "Add Item"}
            </button>
          </div>
        </form>
      </DetailDrawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Menu Item?"
        message={`Remove "${deleteTarget?.name}" permanently from this menu?`}
        confirmLabel="Delete Item"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </OwnerShell>
  );
}
