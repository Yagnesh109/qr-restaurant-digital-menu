"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Paintbrush, RotateCcw, Save } from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { useOwner } from "@/components/owner/OwnerContext";
import {
  EmptyState,
  LoadingSkeleton,
  PageHeader,
  RestaurantContextRequired,
} from "@/components/owner/ui";
import { PublicMenuRenderer } from "@/components/PublicMenuRenderer";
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
  ThemeSettings,
} from "@/types/menu";

export default function MenuAppearancePage() {
  const { selectedRestaurant, selectedRestaurantId, notify, notifyError } = useOwner();
  const [menus, setMenus] = useState<MenuRecord[]>([]);
  const [menuId, setMenuId] = useState("");
  const [menu, setMenu] = useState<MenuRecord | null>(null);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [items, setItems] = useState<ItemRecord[]>([]);
  const [settings, setSettings] = useState<ThemeSettings>(DEFAULT_THEME_SETTINGS);
  const [savedSettings, setSavedSettings] = useState<ThemeSettings>(DEFAULT_THEME_SETTINGS);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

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

  const loadMenu = useCallback(async () => {
    if (!menuId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/menus/${menuId}`);
      if (res.ok) {
        const data = await res.json();
        setMenu(data.menu);
        setCategories(data.categories || []);
        setItems(data.items || []);
        const parsed: ThemeSettings =
          data.theme?.parsedSettings || DEFAULT_THEME_SETTINGS;
        setSettings(parsed);
        setSavedSettings(parsed);
      }
    } finally {
      setLoading(false);
    }
  }, [menuId]);

  useEffect(() => {
    loadMenu();
  }, [loadMenu]);

  const contrast = useMemo(
    () => getContrastRatio(settings.textColor, settings.backgroundColor),
    [settings.textColor, settings.backgroundColor]
  );

  const previewSnapshot: PublishedMenuSnapshot | null = useMemo(() => {
    if (!menu || !selectedRestaurant) return null;
    return {
      menuId: menu.id,
      menuName: menu.name,
      restaurantId: selectedRestaurant.id,
      restaurantName: selectedRestaurant.name,
      slug: selectedRestaurant.slug,
      shortCode: selectedRestaurant.short_code,
      logoUrl: selectedRestaurant.logo_url,
      address: selectedRestaurant.address,
      contactPhone: selectedRestaurant.contact_phone,
      currency: selectedRestaurant.currency as CurrencyCode,
      defaultLanguage: menu.language || "en",
      availableLanguages: ["en"],
      theme: settings,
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
      translations: {},
      publishedAt: new Date().toISOString(),
    };
  }, [menu, selectedRestaurant, categories, items, settings]);

  const handleSave = async () => {
    if (!menuId) return;
    setSaving(true);
    try {
      const res = await fetch("/api/themes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ menuId, settings }),
      });
      const data = await res.json();
      if (!res.ok) {
        notifyError(data.error || "Failed to save appearance.");
      } else {
        setSavedSettings(settings);
        notify("Menu appearance saved!");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <OwnerShell
      breadcrumb={[
        { label: "Customization" },
        { label: "Menu Appearance" },
      ]}
    >
      <PageHeader
        title="Menu Appearance"
        subtitle="Customize restaurant-level colors, typography, layout, and preview live before saving."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {menus.length > 0 && (
              <select
                value={menuId}
                onChange={(e) => setMenuId(e.target.value)}
                className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold"
              >
                {menus.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => setSettings(savedSettings)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
            <button
              type="button"
              disabled={saving || !menuId}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving..." : "Save Appearance"}
            </button>
          </div>
        }
      />

      {!selectedRestaurantId ? (
        <RestaurantContextRequired featureName="Menu Appearance" />
      ) : menus.length === 0 ? (
        <EmptyState
          icon={<Paintbrush className="h-6 w-6" />}
          title="No menus yet"
          description="Create a menu first to customize its public appearance."
        />
      ) : loading ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Controls Panel */}
          <div className="space-y-5 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm lg:col-span-6">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-stone-700">
                  Color Mode
                </label>
                <select
                  value={settings.mode}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      mode: e.target.value as "light" | "dark",
                    })
                  }
                  className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold"
                >
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700">
                  Item Layout
                </label>
                <select
                  value={settings.layout}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      layout: e.target.value as "classic" | "cards" | "compact",
                    })
                  }
                  className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold"
                >
                  <option value="cards">Cards</option>
                  <option value="classic">Classic List</option>
                  <option value="compact">Compact</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700">
                Font Style
              </label>
              <select
                value={settings.fontFamily}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    fontFamily: e.target.value as ThemeSettings["fontFamily"],
                  })
                }
                className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold"
              >
                {CURATED_FONTS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label} — {f.sample}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {(
                [
                  ["primaryColor", "Primary Color"],
                  ["secondaryColor", "Secondary Color"],
                  ["backgroundColor", "Background Color"],
                  ["textColor", "Text Color"],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <label className="block text-xs font-bold text-stone-700">
                    {label}
                  </label>
                  <div className="mt-1.5 flex items-center gap-2">
                    <input
                      type="color"
                      value={settings[key]}
                      onChange={(e) =>
                        setSettings({ ...settings, [key]: e.target.value })
                      }
                      className="h-9 w-10 cursor-pointer rounded-lg border border-stone-200"
                    />
                    <input
                      value={settings[key]}
                      onChange={(e) =>
                        setSettings({ ...settings, [key]: e.target.value })
                      }
                      className="w-full rounded-xl border border-stone-200 px-2.5 py-2 font-mono text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div
              className={`rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                contrast >= 4.5
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
            >
              WCAG Text Contrast Ratio: <strong>{contrast}:1</strong>{" "}
              {contrast >= 4.5 ? "(Good readability)" : "(Consider higher contrast)"}
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700">
                About Text
              </label>
              <textarea
                rows={2}
                value={settings.aboutText || ""}
                onChange={(e) =>
                  setSettings({ ...settings, aboutText: e.target.value })
                }
                className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700">
                Hours Text
              </label>
              <input
                value={settings.hoursText || ""}
                onChange={(e) =>
                  setSettings({ ...settings, hoursText: e.target.value })
                }
                className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-5 text-xs font-semibold text-stone-700">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={settings.showLogo}
                  onChange={(e) =>
                    setSettings({ ...settings, showLogo: e.target.checked })
                  }
                />
                Show Restaurant Logo
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={settings.showVegFilter}
                  onChange={(e) =>
                    setSettings({ ...settings, showVegFilter: e.target.checked })
                  }
                />
                Show Veg / Non-Veg Filter
              </label>
            </div>
          </div>

          {/* Live Mobile Preview */}
          <div className="flex flex-col items-center lg:col-span-6">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-stone-500">
              Live Public Menu Preview
            </p>
            <div className="w-full max-w-[390px] overflow-hidden rounded-[2rem] border-8 border-stone-900 bg-white shadow-2xl">
              <div className="max-h-[640px] overflow-y-auto">
                {previewSnapshot ? (
                  <PublicMenuRenderer
                    snapshot={previewSnapshot}
                    isPreview
                  />
                ) : null}
              </div>
            </div>
          </div>
        </div>
      )}
    </OwnerShell>
  );
}
