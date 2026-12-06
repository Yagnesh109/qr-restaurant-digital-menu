"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Plus,
  Trash2,
  Copy,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Utensils,
  Smartphone,
  ExternalLink,
  Download,
  Eye,
  EyeOff,
  Save,
  LogOut,
  Palette,
  X,
} from "lucide-react";
import { PublicMenuRenderer } from "@/components/PublicMenuRenderer";
import { StatusBadge } from "@/components/StatusBadge";
import { formatPrice } from "@/lib/currency";
import { restaurantUrl } from "@/lib/url-mask";
import {
  CURATED_FONTS,
  DEFAULT_THEME_SETTINGS,
  getContrastRatio,
} from "@/lib/theme";
import type {
  CategoryRecord,
  CurrencyCode,
  ItemRecord,
  MenuRecord,
  PublishedMenuSnapshot,
  PublishedTranslationMap,
  RestaurantRecord,
  TemplateRecord,
  ThemeSettings,
} from "@/types/menu";

interface TranslationRow {
  language: string;
  entity_type: "category" | "item";
  entity_id: string;
  translated_name: string;
  translated_description: string | null;
}

interface ImportValidationState {
  totalRows: number;
  validRows: Array<{
    rowNumber: number;
    category: string;
    itemName: string;
    description: string;
    pricePaise: number;
    isVeg: boolean;
    isAvailable: boolean;
    imageUrl: string | null;
  }>;
  errors: Array<{ rowNumber: number; field: string; message: string }>;
  duplicateWarnings: string[];
}

function MenuBuilderContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const menuId = params.id;

  const initialTab =
    searchParams.get("tab") === "import" ? "import" : "builder";

  const [menu, setMenu] = useState<MenuRecord | null>(null);
  const [restaurant, setRestaurant] = useState<RestaurantRecord | null>(null);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [items, setItems] = useState<ItemRecord[]>([]);
  const [theme, setTheme] = useState<ThemeSettings>(DEFAULT_THEME_SETTINGS);
  const [templates, setTemplates] = useState<
    Array<TemplateRecord & { settings: ThemeSettings }>
  >([]);
  const [translations, setTranslations] = useState<TranslationRow[]>([]);

  const [tab, setTab] = useState<
    "builder" | "theme" | "import"
  >(initialTab);
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [unsavedTheme, setUnsavedTheme] = useState(false);

  // Builder inputs
  const [newCatName, setNewCatName] = useState("");
  const [renameCatTarget, setRenameCatTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [renameCatValue, setRenameCatValue] = useState("");
  const [deleteCatId, setDeleteCatId] = useState<string | null>(null);
  const [addingItemCatId, setAddingItemCatId] = useState<string | null>(null);
  const [itemForm, setItemForm] = useState({
    name: "",
    description: "",
    price: "",
    is_veg: true,
    image_url: "" as string | null,
  });
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);

  // Import state
  const [importValidation, setImportValidation] =
    useState<ImportValidationState | null>(null);
  const [importMode, setImportMode] = useState<"append" | "replace">("append");
  const [importing, setImporting] = useState(false);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 4500);
  };

  const loadMenu = useCallback(async () => {
    const res = await fetch(`/api/menus/${menuId}`);
    if (res.status === 401) {
      router.push("/auth/login");
      return;
    }
    if (!res.ok) {
      setError("Menu not found or unauthorized.");
      setLoading(false);
      return;
    }
    const data = await res.json();
    setMenu(data.menu);
    setRestaurant(data.restaurant);
    setCategories(data.categories || []);
    setItems(data.items || []);
    setTheme(data.theme?.parsedSettings || DEFAULT_THEME_SETTINGS);
    setTranslations(data.translations || []);
    setUnsavedTheme(false);
    setLoading(false);
  }, [menuId, router]);

  useEffect(() => {
    loadMenu();
  }, [loadMenu]);

  useEffect(() => {
    fetch("/api/templates")
      .then((r) => (r.ok ? r.json() : null))
      .then((tplData) => {
        if (tplData?.templates) setTemplates(tplData.templates);
      })
      .catch(() => {});
  }, []);

  // Warn before leaving if theme changes aren't saved (FR-MB-09)
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (unsavedTheme) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [unsavedTheme]);

  // Live preview snapshot constructed directly from current draft state (FR-TP-05, FR-TC-03)
  const previewSnapshot: PublishedMenuSnapshot | null = useMemo(() => {
    if (!menu || !restaurant) return null;

    const transMap: PublishedTranslationMap = {};
    for (const row of translations) {
      if (!transMap[row.language]) {
        transMap[row.language] = { categories: {}, items: {} };
      }
      if (row.entity_type === "category") {
        transMap[row.language].categories[row.entity_id] = {
          name: row.translated_name,
        };
      } else {
        transMap[row.language].items[row.entity_id] = {
          name: row.translated_name,
          description: row.translated_description || "",
        };
      }
    }

    let langs = [menu.language || "en"];
    try {
      langs = JSON.parse(menu.available_languages) as string[];
    } catch {
      // ignore
    }

    return {
      menuId: menu.id,
      menuName: menu.name,
      restaurantId: restaurant.id,
      restaurantName: restaurant.name,
      slug: restaurant.slug,
      shortCode: restaurant.short_code,
      logoUrl: restaurant.logo_url,
      address: restaurant.address,
      contactPhone: restaurant.contact_phone,
      currency: restaurant.currency as CurrencyCode,
      defaultLanguage: menu.language || "en",
      availableLanguages: langs,
      theme,
      categories: categories.map((c) => ({
        id: c.id,
        name: c.name,
        sortOrder: c.sort_order,
        items: items
          .filter((i) => i.category_id === c.id)
          .map((i) => ({
            id: i.id,
            name: i.name,
            description: i.description,
            price: i.price,
            imageUrl: i.image_url,
            isVeg: Boolean(i.is_veg),
            isAvailable: Boolean(i.is_available),
            sortOrder: i.sort_order,
          })),
      })),
      translations: transMap,
      publishedAt: new Date().toISOString(),
    };
  }, [menu, restaurant, categories, items, theme, translations]);

  // Category actions
  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const res = await fetch(`/api/menus/${menuId}/categories`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newCatName }),
    });
    if (res.ok) {
      setNewCatName("");
      await loadMenu();
      notify("Category added to draft.");
    }
  };

  const handleRenameCategory = (catId: string, currentName: string) => {
    setRenameCatTarget({ id: catId, name: currentName });
    setRenameCatValue(currentName);
  };

  const submitRenameCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameCatTarget) return;
    const trimmed = renameCatValue.trim();
    if (!trimmed || trimmed === renameCatTarget.name) {
      setRenameCatTarget(null);
      return;
    }
    await fetch(`/api/categories/${renameCatTarget.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: trimmed }),
    });
    setRenameCatTarget(null);
    await loadMenu();
    notify("Category renamed.");
  };

  const handleDuplicateCategory = async (catId: string) => {
    await fetch(`/api/categories/${catId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ duplicate: true }),
    });
    await loadMenu();
    notify("Category duplicated.");
  };

  const handleDeleteCategory = (catId: string) => {
    setDeleteCatId(catId);
  };

  const confirmDeleteCategory = async () => {
    if (!deleteCatId) return;
    await fetch(`/api/categories/${deleteCatId}`, { method: "DELETE" });
    setDeleteCatId(null);
    await loadMenu();
    notify("Category deleted.");
  };

  const handleMoveCategory = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= categories.length) return;
    const next = [...categories];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setCategories(next);
    await fetch("/api/reorder", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "categories",
        menuId,
        orderedIds: next.map((c) => c.id),
      }),
    });
  };

  // Item actions
  const handleSaveItem = async (e: React.FormEvent, categoryId: string) => {
    e.preventDefault();
    setError(null);
    const url = editingItemId
      ? `/api/items/${editingItemId}`
      : `/api/categories/${categoryId}/items`;
    const method = editingItemId ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: itemForm.name,
        description: itemForm.description,
        price: itemForm.price,
        is_veg: itemForm.is_veg,
        image_url: itemForm.image_url,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not save item.");
      return;
    }
    setAddingItemCatId(null);
    setEditingItemId(null);
    setItemForm({ name: "", description: "", price: "", is_veg: true, image_url: null });
    await loadMenu();
    notify(editingItemId ? "Item updated in draft." : "Item added to draft.");
  };

  const handleItemPhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: form });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Image rejected.");
    } else {
      setItemForm((prev) => ({ ...prev, image_url: data.url }));
    }
  };

  const handleToggleAvailability = async (item: ItemRecord) => {
    const res = await fetch(`/api/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_available: !item.is_available }),
    });
    if (res.ok) {
      await loadMenu();
      notify(
        item.is_available
          ? `"${item.name}" marked unavailable.`
          : `"${item.name}" marked available.`
      );
    }
  };

  const handleDuplicateItem = async (itemId: string) => {
    await fetch(`/api/items/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ duplicate: true }),
    });
    await loadMenu();
    notify("Item duplicated.");
  };

  const handleDeleteItem = async (itemId: string) => {
    const res = await fetch(`/api/items/${itemId}`, { method: "DELETE" });
    if (res.ok) {
      await loadMenu();
      notify("Dish deleted.");
    }
  };

  const handleDropItemIntoCategory = async (targetCategoryId: string) => {
    if (!draggedItemId) return;
    const item = items.find((i) => i.id === draggedItemId);
    setDraggedItemId(null);
    if (!item || item.category_id === targetCategoryId) return;

    await fetch(`/api/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category_id: targetCategoryId }),
    });
    await loadMenu();
    notify("Item moved to category.");
  };

  const handleBulkAction = async (
    action: "mark_unavailable" | "mark_available" | "delete"
  ) => {
    if (selectedItemIds.length === 0) return;
    await fetch("/api/items/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemIds: selectedItemIds, action }),
    });
    setSelectedItemIds([]);
    await loadMenu();
    notify("Bulk update applied to draft.");
  };

  // Theme actions
  const handleApplyTemplate = async (templateId: string) => {
    setError(null);
    const res = await fetch("/api/themes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ menuId, templateId }),
    });
    const data = await res.json();
    if (res.ok) {
      setTheme(data.settings);
      setUnsavedTheme(false);
      notify("Template applied! Click Publish Live when ready.");
    }
  };

  const handleSaveTheme = async () => {
    setError(null);
    const res = await fetch("/api/themes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ menuId, settings: theme }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not save theme.");
    } else {
      setUnsavedTheme(false);
      notify("Theme saved to draft.");
    }
  };

  // Publish / Unpublish (FR-MB-08)
  const handlePublish = async () => {
    setError(null);
    if (unsavedTheme) {
      await handleSaveTheme();
    }
    const res = await fetch(`/api/menus/${menuId}/publish`, { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Publish failed.");
    } else {
      await loadMenu();
      notify("Menu published live! QR codes now serve this version.");
    }
  };

  const handleUnpublish = async () => {
    const res = await fetch(`/api/menus/${menuId}/unpublish`, {
      method: "POST",
    });
    if (res.ok) {
      await loadMenu();
      notify("Menu reverted to Draft.");
    }
  };

  // Bulk Import handlers
  const handleUploadSpreadsheet = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setImporting(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`/api/menus/${menuId}/import`, {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Validation failed.");
      } else {
        setImportValidation(data);
      }
    } finally {
      setImporting(false);
      e.target.value = "";
    }
  };

  const handleConfirmImport = async () => {
    if (!importValidation || importValidation.validRows.length === 0) return;
    setImporting(true);
    try {
      const res = await fetch(`/api/menus/${menuId}/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: importMode,
          rows: importValidation.validRows,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setImportValidation(null);
        setTab("builder");
        await loadMenu();
        notify(data.message);
      } else {
        setError(data.error || "Import failed.");
      }
    } finally {
      setImporting(false);
    }
  };

  const contrastRatio = getContrastRatio(
    theme.textColor,
    theme.backgroundColor
  );

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/auth/login");
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-50 text-sm text-stone-500">
        Loading menu builder...
      </div>
    );
  }

  if (!menu || !restaurant) {
    return (
      <div className="p-8 text-center">
        <p className="text-sm font-bold text-red-600">{error || "Not found."}</p>
        <Link href="/dashboard" className="mt-4 inline-block underline">
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-100">
      {/* Single Unified Sticky Navbar */}
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 px-4 py-3 backdrop-blur-md sm:px-6 lg:px-8">
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/dashboard"
              className="text-base font-extrabold tracking-tight text-stone-900"
            >
              MenuPulse
            </Link>
            <span className="text-stone-300">|</span>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-extrabold text-stone-900">
                {menu.name}
              </h1>
              <StatusBadge status={menu.status} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowMobilePreview((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2 text-xs font-bold lg:hidden"
            >
              <Smartphone className="h-3.5 w-3.5" />
              {showMobilePreview ? "Hide Preview" : "Phone Preview"}
            </button>

            {menu.status === "published" && (
              <>
                <Link
                  href={`/m/${restaurant.slug}?menu=${menu.id}`}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
                >
                  Open Live <ExternalLink className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={handleUnpublish}
                  className="rounded-xl border border-stone-200 px-3 py-2 text-xs font-bold text-stone-600 hover:bg-stone-100"
                >
                  Unpublish
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handlePublish}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-brand-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              {menu.status === "published" ? "Publish Updates Live" : "Publish Live"}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="w-full px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Link
            href={restaurantUrl(restaurant.id)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </Link>
          <button
            type="button"
            onClick={() => setTemplateModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-50"
          >
            <Palette className="h-3.5 w-3.5 text-brand-600" />
            Change Template
          </button>
        </div>

        {toast && (
          <div className="fixed bottom-5 right-5 z-50 flex max-w-sm items-start gap-3 rounded-2xl border border-emerald-200 bg-white p-4 text-xs shadow-2xl">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <div className="min-w-0 flex-1">
              <p className="font-extrabold text-stone-900">{toast}</p>
              <p className="mt-0.5 text-[11px] text-stone-500">
                {menu.status === "published"
                  ? "Live QR menu updated automatically."
                  : "Menu is in Draft — click Publish Live to make changes visible."}
              </p>
              {menu.status !== "published" && (
                <button
                  type="button"
                  onClick={handlePublish}
                  className="mt-2 rounded-lg bg-brand-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-brand-700"
                >
                  Publish Live
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-stone-400 hover:text-stone-700"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        {error && (
          <div className="fixed bottom-5 left-5 z-50 flex max-w-sm items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700 shadow-xl">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="ml-2 text-red-400 hover:text-red-700"
              aria-label="Dismiss error"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* LEFT WORKSPACE */}
          <div className="space-y-5 lg:col-span-7 xl:col-span-8">
            {/* Workspace Tab Switcher */}
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-stone-200 bg-white p-2">
              {(
                [
                  { id: "builder", label: "Dishes & Categories" },
                  { id: "import", label: "Bulk Import (CSV / Excel)" },
                  { id: "theme", label: "Theme & Layout" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    tab === item.id
                      ? "bg-stone-900 text-white shadow-sm"
                      : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* TAB 1: MENU BUILDER */}
            {tab === "builder" && (
              <div className="space-y-5">
                {/* Add Category + Bulk Actions Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4">
                  <form
                    onSubmit={handleAddCategory}
                    className="flex flex-1 gap-2"
                  >
                    <input
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      placeholder="New category name (e.g. Starters, Wood-Fired Pizza)"
                      className="flex-1 rounded-xl border border-stone-200 px-3 py-2 text-sm"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Category
                    </button>
                  </form>
                  <button
                    type="button"
                    onClick={() => setTab("import")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100"
                  >
                    <Upload className="h-3.5 w-3.5 text-brand-600" />
                    Bulk CSV / Excel
                  </button>

                  {selectedItemIds.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 px-3 py-1.5 text-xs">
                      <span className="font-bold text-amber-900">
                        {selectedItemIds.length} selected
                      </span>
                      <button
                        type="button"
                        onClick={() => handleBulkAction("mark_unavailable")}
                        className="rounded-lg bg-white px-2 py-1 font-bold text-stone-700 shadow-sm"
                      >
                        Mark Unavailable
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBulkAction("delete")}
                        className="rounded-lg bg-red-600 px-2 py-1 font-bold text-white"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>

                {/* Categories List */}
                {categories.length === 0 ? (
                  <div className="rounded-3xl border-2 border-dashed border-stone-300 bg-white p-10 text-center">
                    <Utensils className="mx-auto h-8 w-8 text-stone-400" />
                    <p className="mt-2 font-bold">Your draft menu is empty</p>
                    <p className="mt-1 text-xs text-stone-500">
                      Add a category above or switch to CSV / Excel Import to bulk
                      load items.
                    </p>
                  </div>
                ) : (
                  categories.map((cat, idx) => {
                    const catItems = items.filter(
                      (i) => i.category_id === cat.id
                    );
                    return (
                      <div
                        key={cat.id}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => handleDropItemIntoCategory(cat.id)}
                        className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
                          <div className="flex items-center gap-2">
                            <h2 className="text-base font-extrabold text-stone-900">
                              {cat.name}
                            </h2>
                            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-600">
                              {catItems.length} items
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleMoveCategory(idx, -1)}
                              disabled={idx === 0}
                              className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 disabled:opacity-30"
                              title="Move Up"
                            >
                              <ArrowUp className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveCategory(idx, 1)}
                              disabled={idx === categories.length - 1}
                              className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 disabled:opacity-30"
                              title="Move Down"
                            >
                              <ArrowDown className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRenameCategory(cat.id, cat.name)}
                              className="rounded-lg px-2 py-1 text-xs font-semibold text-stone-600 hover:bg-stone-100"
                            >
                              Rename
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicateCategory(cat.id)}
                              className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
                              title="Duplicate Category"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCategory(cat.id)}
                              className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                              title="Delete Category"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Items inside Category */}
                        <div className="mt-3 space-y-2.5">
                          {catItems.map((item) => (
                            <div
                              key={item.id}
                              draggable
                              onDragStart={() => setDraggedItemId(item.id)}
                              className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3 transition ${
                                item.is_available
                                  ? "border-stone-200 bg-stone-50/60"
                                  : "border-stone-200 bg-stone-100 opacity-65"
                              }`}
                            >
                              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                                <input
                                  type="checkbox"
                                  checked={selectedItemIds.includes(item.id)}
                                  onChange={(e) => {
                                    setSelectedItemIds((prev) =>
                                      e.target.checked
                                        ? [...prev, item.id]
                                        : prev.filter((x) => x !== item.id)
                                    );
                                  }}
                                  className="mt-1"
                                />
                                {item.image_url && (
                                  <img
                                    src={item.image_url}
                                    alt={item.name}
                                    className="h-12 w-12 shrink-0 rounded-xl object-cover"
                                  />
                                )}
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span
                                      className={`inline-block h-2.5 w-2.5 rounded-full ${
                                        item.is_veg
                                          ? "bg-emerald-600"
                                          : "bg-red-600"
                                      }`}
                                    />
                                    <p className="truncate text-sm font-bold text-stone-900">
                                      {item.name}
                                    </p>
                                    <span className="font-sans text-sm font-bold tabular-nums text-brand-700">
                                      {formatPrice(
                                        item.price,
                                        restaurant.currency as CurrencyCode
                                      )}
                                    </span>
                                  </div>
                                  {item.description && (
                                    <p className="mt-0.5 line-clamp-1 text-xs text-stone-500">
                                      {item.description}
                                    </p>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 text-xs">
                                <button
                                  type="button"
                                  onClick={() => handleToggleAvailability(item)}
                                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-bold ${
                                    item.is_available
                                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                      : "border-stone-300 bg-white text-stone-600"
                                  }`}
                                >
                                  {item.is_available ? (
                                    <>
                                      <Eye className="h-3 w-3" /> In Stock
                                    </>
                                  ) : (
                                    <>
                                      <EyeOff className="h-3 w-3" /> Sold Out
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingItemId(item.id);
                                    setAddingItemCatId(cat.id);
                                    setItemForm({
                                      name: item.name,
                                      description: item.description,
                                      price: (item.price / 100).toFixed(2),
                                      is_veg: Boolean(item.is_veg),
                                      image_url: item.image_url,
                                    });
                                  }}
                                  className="rounded-lg border border-stone-200 bg-white px-2.5 py-1 font-semibold text-stone-700 hover:bg-stone-100"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDuplicateItem(item.id)}
                                  className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-200"
                                  title="Duplicate Item"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteItem(item.id)}
                                  className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                                  title="Delete Item"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Add / Edit Item Inline Form */}
                        {addingItemCatId === cat.id ? (
                          <form
                            onSubmit={(e) => handleSaveItem(e, cat.id)}
                            className="mt-4 space-y-3 rounded-2xl border border-brand-200 bg-orange-50/40 p-4"
                          >
                            <p className="text-xs font-extrabold text-stone-800">
                              {editingItemId ? "Edit Item" : `Add Item to ${cat.name}`}
                            </p>
                            <div className="grid gap-3 sm:grid-cols-3">
                              <input
                                required
                                value={itemForm.name}
                                onChange={(e) =>
                                  setItemForm((p) => ({ ...p, name: e.target.value }))
                                }
                                placeholder="Item name (e.g. Paneer Tikka)"
                                className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm sm:col-span-2"
                              />
                              <input
                                required
                                value={itemForm.price}
                                onChange={(e) =>
                                  setItemForm((p) => ({
                                    ...p,
                                    price: e.target.value,
                                  }))
                                }
                                placeholder={`Price (${restaurant.currency}) e.g. 249.50`}
                                className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
                              />
                            </div>
                            <textarea
                              rows={2}
                              value={itemForm.description}
                              onChange={(e) =>
                                setItemForm((p) => ({
                                  ...p,
                                  description: e.target.value,
                                }))
                              }
                              placeholder="Short description, ingredients or spice note..."
                              className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="flex items-center gap-4 text-xs font-bold">
                                <label className="flex items-center gap-1.5">
                                  <input
                                    type="radio"
                                    checked={itemForm.is_veg}
                                    onChange={() =>
                                      setItemForm((p) => ({ ...p, is_veg: true }))
                                    }
                                  />
                                  Veg
                                </label>
                                <label className="flex items-center gap-1.5">
                                  <input
                                    type="radio"
                                    checked={!itemForm.is_veg}
                                    onChange={() =>
                                      setItemForm((p) => ({ ...p, is_veg: false }))
                                    }
                                  />
                                  Non-Veg
                                </label>

                                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-stone-700">
                                  <Upload className="h-3.5 w-3.5" />
                                  <span>
                                    {itemForm.image_url ? "Photo ✓" : "Upload Photo"}
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={handleItemPhotoUpload}
                                    className="hidden"
                                  />
                                </label>
                              </div>

                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAddingItemCatId(null);
                                    setEditingItemId(null);
                                  }}
                                  className="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="submit"
                                  className="rounded-xl bg-brand-600 px-4 py-1.5 text-xs font-bold text-white"
                                >
                                  Save Item
                                </button>
                              </div>
                            </div>
                          </form>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingItemId(null);
                              setAddingItemCatId(cat.id);
                              setItemForm({
                                name: "",
                                description: "",
                                price: "",
                                is_veg: true,
                                image_url: null,
                              });
                            }}
                            className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-dashed border-stone-300 px-3.5 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
                          >
                            <Plus className="h-3.5 w-3.5" /> Add Dish / Drink
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* TAB 2: TEMPLATES & THEME CUSTOMISER (FR-TP-01..05, FR-TC-01..06, FR-CD-01..03) */}
            {tab === "theme" && (
              <div className="space-y-6">
                <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
                  <h2 className="text-base font-extrabold">
                    1. Ready-Made Templates (Switch Anytime Without Losing Data)
                  </h2>
                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    {templates.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleApplyTemplate(tpl.id)}
                        className="rounded-2xl border border-stone-200 p-3 text-left transition hover:border-brand-500"
                      >
                        <div
                          className="mb-2 flex h-12 items-end justify-between rounded-xl p-2"
                          style={{
                            backgroundColor: tpl.settings.backgroundColor,
                            color: tpl.settings.textColor,
                          }}
                        >
                          <span className="text-xs font-bold">{tpl.name}</span>
                          <span
                            className="h-3 w-3 rounded-full"
                            style={{ backgroundColor: tpl.settings.primaryColor }}
                          />
                        </div>
                        <p className="text-[11px] text-stone-500">
                          {tpl.category_tag}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-base font-extrabold">
                      2. Full Theme & Block Customiser
                    </h2>
                    <button
                      type="button"
                      onClick={handleSaveTheme}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white"
                    >
                      <Save className="h-3.5 w-3.5" /> Save Theme to Draft
                    </button>
                  </div>

                  {/* WCAG Contrast Check (FR-TC-04) */}
                  <div
                    className={`mt-4 flex items-center justify-between rounded-xl border p-3 text-xs ${
                      contrastRatio < 4.5
                        ? "border-amber-300 bg-amber-50 text-amber-900"
                        : "border-emerald-200 bg-emerald-50 text-emerald-800"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {contrastRatio < 4.5 ? (
                        <AlertTriangle className="h-4 w-4 text-amber-600" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      )}
                      <span>
                        Text vs Background Contrast Ratio:{" "}
                        <strong>{contrastRatio}:1</strong>{" "}
                        {contrastRatio < 4.5
                          ? "(Low contrast — adjust text or background color for readability)"
                          : "(Passes WCAG AA readability)"}
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-bold text-stone-700">
                        Appearance Mode
                      </label>
                      <div className="mt-1 grid grid-cols-2 gap-2">
                        {(["light", "dark"] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => {
                              setTheme((t) => ({
                                ...t,
                                mode: m,
                                backgroundColor:
                                  m === "dark" ? "#111827" : "#fffaf5",
                                textColor: m === "dark" ? "#f9fafb" : "#1c1917",
                              }));
                              setUnsavedTheme(true);
                            }}
                            className={`rounded-xl border py-2 text-xs font-bold capitalize ${
                              theme.mode === m
                                ? "border-brand-600 bg-brand-50 text-brand-700"
                                : "border-stone-200"
                            }`}
                          >
                            {m} Mode
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-700">
                        Menu Layout
                      </label>
                      <select
                        value={theme.layout}
                        onChange={(e) => {
                          setTheme((t) => ({
                            ...t,
                            layout: e.target.value as ThemeSettings["layout"],
                          }));
                          setUnsavedTheme(true);
                        }}
                        className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                      >
                        <option value="cards">Cards (Modern)</option>
                        <option value="classic">Classic Editorial List</option>
                        <option value="compact">Compact 2-Column Grid</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-700">
                        Font Style
                      </label>
                      <select
                        value={theme.fontFamily}
                        onChange={(e) => {
                          setTheme((t) => ({
                            ...t,
                            fontFamily: e.target
                              .value as ThemeSettings["fontFamily"],
                          }));
                          setUnsavedTheme(true);
                        }}
                        className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                      >
                        {CURATED_FONTS.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-700">
                        Colors (Primary / Background / Text)
                      </label>
                      <div className="mt-1 flex items-center gap-3">
                        <input
                          type="color"
                          title="Primary Accent"
                          value={theme.primaryColor}
                          onChange={(e) => {
                            setTheme((t) => ({
                              ...t,
                              primaryColor: e.target.value,
                            }));
                            setUnsavedTheme(true);
                          }}
                          className="h-9 w-12 cursor-pointer rounded-lg border"
                        />
                        <input
                          type="color"
                          title="Background"
                          value={theme.backgroundColor}
                          onChange={(e) => {
                            setTheme((t) => ({
                              ...t,
                              backgroundColor: e.target.value,
                            }));
                            setUnsavedTheme(true);
                          }}
                          className="h-9 w-12 cursor-pointer rounded-lg border"
                        />
                        <input
                          type="color"
                          title="Text Color"
                          value={theme.textColor}
                          onChange={(e) => {
                            setTheme((t) => ({
                              ...t,
                              textColor: e.target.value,
                            }));
                            setUnsavedTheme(true);
                          }}
                          className="h-9 w-12 cursor-pointer rounded-lg border"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-700">
                        About Story Text
                      </label>
                      <input
                        value={theme.aboutText || ""}
                        onChange={(e) => {
                          setTheme((t) => ({ ...t, aboutText: e.target.value }));
                          setUnsavedTheme(true);
                        }}
                        className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-700">
                        Opening Hours Text
                      </label>
                      <input
                        value={theme.hoursText || ""}
                        onChange={(e) => {
                          setTheme((t) => ({ ...t, hoursText: e.target.value }));
                          setUnsavedTheme(true);
                        }}
                        className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  {/* Block-Based Section Order (FR-CD-01, FR-CD-03) */}
                  <div className="mt-6 border-t border-stone-100 pt-5">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-stone-600">
                      Page Sections Order (Block Editor)
                    </h3>
                    <div className="mt-3 space-y-2">
                      {theme.sections.map((sec, idx) => (
                        <div
                          key={sec.id}
                          className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={sec.enabled}
                              disabled={sec.type === "menu"}
                              onChange={(e) => {
                                const next = [...theme.sections];
                                next[idx] = {
                                  ...sec,
                                  enabled: e.target.checked,
                                };
                                setTheme((t) => ({ ...t, sections: next }));
                                setUnsavedTheme(true);
                              }}
                            />
                            <span className="font-bold capitalize">
                              {sec.type} Section
                            </span>
                            {sec.type === "menu" && (
                              <span className="text-[10px] text-stone-500">
                                (Required)
                              </span>
                            )}
                          </div>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => {
                                const next = [...theme.sections];
                                const [m] = next.splice(idx, 1);
                                next.splice(idx - 1, 0, m);
                                setTheme((t) => ({ ...t, sections: next }));
                                setUnsavedTheme(true);
                              }}
                              className="rounded p-1 hover:bg-stone-200 disabled:opacity-30"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === theme.sections.length - 1}
                              onClick={() => {
                                const next = [...theme.sections];
                                const [m] = next.splice(idx, 1);
                                next.splice(idx + 1, 0, m);
                                setTheme((t) => ({ ...t, sections: next }));
                                setUnsavedTheme(true);
                              }}
                              className="rounded p-1 hover:bg-stone-200 disabled:opacity-30"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: BULK UPLOAD CSV / EXCEL (FR-BU-01..05) */}
            {tab === "import" && (
              <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
                <h2 className="text-lg font-extrabold">
                  Bulk Upload Menu (CSV / Excel)
                </h2>
                <p className="mt-1 text-xs text-stone-600">
                  Columns: <code>category, item_name, description, price, veg (Y/N), available (Y/N), image_url</code>.
                  Max 2 MB and 1,000 rows per upload.
                </p>

                <div className="mt-4 flex flex-wrap gap-3">
                  <a
                    href="/api/import/sample?format=csv"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3.5 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
                  >
                    <Download className="h-3.5 w-3.5" /> Sample CSV Sheet
                  </a>
                  <a
                    href="/api/import/sample?format=xlsx"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3.5 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
                  >
                    <Download className="h-3.5 w-3.5" /> Sample Excel (.xlsx)
                  </a>
                </div>

                <label className="mt-5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-stone-300 bg-stone-50 p-8 text-center hover:border-brand-500">
                  <Upload className="h-7 w-7 text-brand-600" />
                  <span className="mt-2 text-sm font-bold text-stone-800">
                    {importing
                      ? "Validating spreadsheet..."
                      : "Click to upload .csv or .xlsx menu file"}
                  </span>
                  <span className="mt-1 text-xs text-stone-500">
                    We validate every row before touching your draft menu.
                  </span>
                  <input
                    type="file"
                    accept=".csv,.xlsx"
                    onChange={handleUploadSpreadsheet}
                    className="hidden"
                  />
                </label>

                {importValidation && (
                  <div className="mt-6 space-y-4 border-t border-stone-100 pt-5">
                    <div className="flex flex-wrap gap-3 text-xs font-bold">
                      <span className="rounded-lg bg-stone-100 px-3 py-1.5">
                        Total Rows: {importValidation.totalRows}
                      </span>
                      <span className="rounded-lg bg-emerald-100 px-3 py-1.5 text-emerald-800">
                        Valid Rows: {importValidation.validRows.length}
                      </span>
                      <span className="rounded-lg bg-red-100 px-3 py-1.5 text-red-800">
                        Row Errors: {importValidation.errors.length}
                      </span>
                    </div>

                    {importValidation.errors.length > 0 && (
                      <div className="max-h-48 overflow-y-auto rounded-2xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                        <p className="font-bold">Row-Level Errors:</p>
                        <ul className="mt-1.5 list-disc space-y-1 pl-4">
                          {importValidation.errors.map((err, i) => (
                            <li key={i}>
                              Row {err.rowNumber} ({err.field}): {err.message}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {importValidation.duplicateWarnings.length > 0 && (
                      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                        <p className="font-bold">Duplicate Warnings:</p>
                        <ul className="mt-1 list-disc pl-4">
                          {importValidation.duplicateWarnings.map((w, i) => (
                            <li key={i}>{w}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {importValidation.validRows.length > 0 && (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-stone-50 p-4">
                        <div className="flex items-center gap-4 text-xs font-bold">
                          <label className="flex items-center gap-1.5">
                            <input
                              type="radio"
                              checked={importMode === "append"}
                              onChange={() => setImportMode("append")}
                            />
                            Append to existing categories
                          </label>
                          <label className="flex items-center gap-1.5">
                            <input
                              type="radio"
                              checked={importMode === "replace"}
                              onChange={() => setImportMode("replace")}
                            />
                            Replace entire draft menu
                          </label>
                        </div>
                        <button
                          type="button"
                          onClick={handleConfirmImport}
                          disabled={importing}
                          className="rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-bold text-white"
                        >
                          Import {importValidation.validRows.length} Valid Items
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* RIGHT: LIVE PHONE PREVIEW (FR-TP-05, FR-TC-03) */}
          <div
            className={`${
              showMobilePreview ? "block" : "hidden lg:block"
            } lg:col-span-5 xl:col-span-4`}
          >
            <div className="sticky top-20">
              <div className="mx-auto w-full max-w-[360px] rounded-[2.5rem] border-[8px] border-stone-900 bg-stone-900 p-2 shadow-2xl">
                <div className="mx-auto mb-2 h-1.5 w-16 rounded-full bg-stone-700" />
                <div className="no-scrollbar h-[620px] overflow-y-auto rounded-[1.85rem] bg-white">
                  {previewSnapshot && (
                    <PublicMenuRenderer
                      snapshot={previewSnapshot}
                      isPreview={true}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
        {templateModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
            onClick={() => setTemplateModalOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-extrabold text-stone-900">
                    Change Menu Template
                  </h3>
                  <p className="mt-0.5 text-xs text-stone-500">
                    Pick a template design below to update your draft menu style.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTemplateModalOpen(false)}
                  aria-label="Close template modal"
                  className="rounded-xl p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {templates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={async () => {
                      await handleApplyTemplate(tpl.id);
                      setTemplateModalOpen(false);
                    }}
                    className="rounded-2xl border border-stone-200 p-4 text-left transition hover:border-brand-500 hover:bg-brand-50/30"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-stone-900">
                        {tpl.name}
                      </span>
                      <div className="flex items-center gap-1">
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-black/10"
                          style={{
                            backgroundColor: tpl.settings.backgroundColor,
                          }}
                        />
                        <span
                          className="h-3.5 w-3.5 rounded-full"
                          style={{ backgroundColor: tpl.settings.primaryColor }}
                        />
                        <span
                          className="h-3.5 w-3.5 rounded-full"
                          style={{
                            backgroundColor: tpl.settings.secondaryColor,
                          }}
                        />
                      </div>
                    </div>
                    <p className="mt-1 text-[11px] font-semibold text-brand-700">
                      {tpl.category_tag} · {tpl.settings.mode} ·{" "}
                      {tpl.settings.layout}
                    </p>
                    <p className="mt-1 text-xs text-stone-500">
                      {tpl.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {renameCatTarget && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
            onClick={() => setRenameCatTarget(null)}
          >
            <form
              onSubmit={submitRenameCategory}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl"
            >
              <h3 className="text-lg font-extrabold text-stone-900">
                Rename Category
              </h3>
              <input
                required
                autoFocus
                value={renameCatValue}
                onChange={(e) => setRenameCatValue(e.target.value)}
                className="mt-4 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
              />
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRenameCatTarget(null)}
                  className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700"
                >
                  Save Name
                </button>
              </div>
            </form>
          </div>
        )}

        {deleteCatId && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
            onClick={() => setDeleteCatId(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl"
            >
              <h3 className="text-lg font-extrabold text-stone-900">
                Delete Category?
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-stone-600">
                This will permanently remove this category and all items inside it from your draft menu.
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteCatId(null)}
                  className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmDeleteCategory}
                  className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
                >
                  Delete Category
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function MenuBuilderPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-stone-50 text-sm text-stone-500">
          Loading menu builder...
        </div>
      }
    >
      <MenuBuilderContent />
    </Suspense>
  );
}
