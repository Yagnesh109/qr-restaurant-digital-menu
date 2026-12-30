"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Languages, Save, CheckCircle2, AlertCircle } from "lucide-react";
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

const TARGET_LANGUAGES = [
  { code: "hi", label: "Hindi (हिंदी)" },
  { code: "es", label: "Spanish (Español)" },
  { code: "fr", label: "French (Français)" },
  { code: "ar", label: "Arabic (العربية)" },
  { code: "ta", label: "Tamil (தமிழ்)" },
];

interface TranslationRow {
  language: string;
  entity_type: "category" | "item";
  entity_id: string;
  translated_name: string;
  translated_description: string | null;
}

export default function TranslationsPage() {
  const { selectedRestaurantId, notify, notifyError } = useOwner();
  const [menus, setMenus] = useState<MenuRecord[]>([]);
  const [menuId, setMenuId] = useState("");
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [items, setItems] = useState<ItemRecord[]>([]);
  const [savedRows, setSavedRows] = useState<TranslationRow[]>([]);
  const [loading, setLoading] = useState(false);

  const [lang, setLang] = useState("hi");
  const [drafts, setDrafts] = useState<
    Record<string, { name: string; description: string }>
  >({});
  const [saving, setSaving] = useState(false);
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);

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
        setCategories(data.categories || []);
        setItems(data.items || []);
        setSavedRows(data.translations || []);
      }
    } finally {
      setLoading(false);
    }
  }, [menuId]);

  useEffect(() => {
    loadMenu();
  }, [loadMenu]);

  useEffect(() => {
    const next: Record<string, { name: string; description: string }> = {};
    for (const row of savedRows) {
      if (row.language === lang) {
        next[`${row.entity_type}:${row.entity_id}`] = {
          name: row.translated_name || "",
          description: row.translated_description || "",
        };
      }
    }
    setDrafts(next);
  }, [savedRows, lang]);

  const stats = useMemo(() => {
    const total = categories.length + items.length;
    const translated = [
      ...categories.map((c) => `category:${c.id}`),
      ...items.map((i) => `item:${i.id}`),
    ].filter((k) => drafts[k]?.name?.trim()).length;
    return {
      total,
      translated,
      missing: Math.max(0, total - translated),
      pct: total > 0 ? Math.round((translated / total) * 100) : 0,
    };
  }, [categories, items, drafts]);

  const hasOverwrites = useMemo(() => {
    return savedRows.some((row) => {
      if (row.language !== lang) return false;
      const d = drafts[`${row.entity_type}:${row.entity_id}`];
      if (!d) return false;
      return (
        d.name.trim() !== (row.translated_name || "").trim() ||
        d.description.trim() !== (row.translated_description || "").trim()
      );
    });
  }, [savedRows, lang, drafts]);

  const performSave = async () => {
    if (!menuId) return;
    setSaving(true);
    setConfirmOverwrite(false);
    try {
      const entries = [
        ...categories.map((c) => ({
          entityType: "category" as const,
          entityId: c.id,
          translatedName: drafts[`category:${c.id}`]?.name?.trim() || "",
        })),
        ...items.map((i) => ({
          entityType: "item" as const,
          entityId: i.id,
          translatedName: drafts[`item:${i.id}`]?.name?.trim() || "",
          translatedDescription:
            drafts[`item:${i.id}`]?.description?.trim() || "",
        })),
      ].filter((e) => e.translatedName);

      const res = await fetch(`/api/menus/${menuId}/translations`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language: lang, entries }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        notifyError(d.error || "Failed to save translations.");
      } else {
        notify("Translations saved.");
        await loadMenu();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveClick = () => {
    if (hasOverwrites) setConfirmOverwrite(true);
    else performSave();
  };

  const setDraftField = (
    key: string,
    field: "name" | "description",
    val: string
  ) => {
    setDrafts((prev) => ({
      ...prev,
      [key]: {
        name: prev[key]?.name || "",
        description: prev[key]?.description || "",
        [field]: val,
      },
    }));
  };

  return (
    <OwnerShell
      breadcrumb={[{ label: "Menu Management" }, { label: "Translations" }]}
    >
      <PageHeader
        title="Translations"
        subtitle="Translate category names, dish titles, and descriptions for international guests."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {menus.length > 0 && (
              <select
                value={menuId}
                onChange={(e) => setMenuId(e.target.value)}
                aria-label="Select menu"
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
              disabled={saving || !menuId}
              onClick={handleSaveClick}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving..." : "Save Translations"}
            </button>
          </div>
        }
      />

      {!selectedRestaurantId ? (
        <RestaurantContextRequired featureName="Translations" />
      ) : menus.length === 0 ? (
        <EmptyState
          icon={<Languages className="h-6 w-6" />}
          title="No menus available"
          description="Create a menu with categories and items before managing translations."
        />
      ) : loading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="space-y-5">
          {/* Language Tabs & Completion */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap gap-1.5">
              {TARGET_LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => setLang(l.code)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    lang === l.code
                      ? "bg-stone-900 text-white"
                      : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="font-semibold text-stone-600">
                {stats.translated}/{stats.total} translated ({stats.pct}%)
              </span>
              <div className="h-2 w-28 overflow-hidden rounded-full bg-stone-100">
                <div
                  className="h-full bg-emerald-500 transition-all"
                  style={{ width: `${stats.pct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Categories Side-by-Side */}
          <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-sm font-extrabold text-stone-900">
              Categories
            </h2>
            {categories.length === 0 ? (
              <p className="text-xs text-stone-500">No categories in this menu.</p>
            ) : (
              <div className="space-y-3">
                {categories.map((c) => {
                  const key = `category:${c.id}`;
                  const val = drafts[key]?.name || "";
                  return (
                    <div
                      key={c.id}
                      className="grid gap-3 rounded-xl border border-stone-100 bg-stone-50 p-3 sm:grid-cols-2"
                    >
                      <div className="flex items-center gap-2 text-xs font-semibold text-stone-700">
                        {val.trim() ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        ) : (
                          <AlertCircle className="h-4 w-4 shrink-0 text-amber-500" />
                        )}
                        <span>{c.name}</span>
                      </div>
                      <input
                        value={val}
                        onChange={(e) => setDraftField(key, "name", e.target.value)}
                        placeholder={`Translated category name (${lang.toUpperCase()})`}
                        className="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-brand-500"
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Items Side-by-Side */}
          <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-sm font-extrabold text-stone-900">
              Menu Items
            </h2>
            {items.length === 0 ? (
              <p className="text-xs text-stone-500">No items in this menu.</p>
            ) : (
              <div className="space-y-3">
                {items.map((item) => {
                  const key = `item:${item.id}`;
                  const d = drafts[key] || { name: "", description: "" };
                  return (
                    <div
                      key={item.id}
                      className="grid gap-3 rounded-xl border border-stone-100 bg-stone-50 p-3.5 lg:grid-cols-2"
                    >
                      <div className="space-y-1 text-xs">
                        <p className="flex items-center gap-1.5 font-bold text-stone-900">
                          {d.name.trim() ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          ) : (
                            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                          )}
                          {item.name}
                        </p>
                        {item.description && (
                          <p className="pl-5 text-[11px] text-stone-500">
                            {item.description}
                          </p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <input
                          value={d.name}
                          onChange={(e) => setDraftField(key, "name", e.target.value)}
                          placeholder={`Translated item name (${lang.toUpperCase()})`}
                          className="w-full rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-brand-500"
                        />
                        <input
                          value={d.description}
                          onChange={(e) =>
                            setDraftField(key, "description", e.target.value)
                          }
                          placeholder={`Translated description (optional)`}
                          className="w-full rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-brand-500"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      <ConfirmDialog
        open={confirmOverwrite}
        title="Overwrite Existing Translations?"
        message="You have edited previously saved translations. Confirm to overwrite those entries with your updated text."
        confirmLabel="Save & Overwrite"
        onConfirm={performSave}
        onCancel={() => setConfirmOverwrite(false)}
      />
    </OwnerShell>
  );
}
