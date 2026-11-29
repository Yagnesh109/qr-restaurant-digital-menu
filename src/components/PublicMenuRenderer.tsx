"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Search,
  Leaf,
  MapPin,
  Phone,
  Clock,
  Globe,
  Flag,
  X,
  Sparkles,
  UtensilsCrossed,
} from "lucide-react";
import { formatPrice } from "@/lib/currency";
import type {
  CurrencyCode,
  PublishedMenuItem,
  PublishedMenuSnapshot,
} from "@/types/menu";

interface PublicMenuRendererProps {
  snapshot: PublishedMenuSnapshot;
  allMenus?: Array<{ menuId: string; menuName: string }>;
  onSelectMenu?: (menuId: string) => void;
  tableLabel?: string | null;
  isPreview?: boolean;
}

const LANGUAGE_LABELS: Record<string, string> = {
  en: "English",
  hi: "हिन्दी (Hindi)",
  es: "Español",
  fr: "Français",
  ar: "العربية (Arabic)",
  ur: "اردو (Urdu)",
};

export function PublicMenuRenderer({
  snapshot,
  allMenus,
  onSelectMenu,
  tableLabel,
  isPreview = false,
}: PublicMenuRendererProps) {
  const { theme } = snapshot;
  const availableLanguages = useMemo(
    () =>
      Array.isArray(snapshot.availableLanguages) &&
      snapshot.availableLanguages.length > 0
        ? snapshot.availableLanguages
        : [snapshot.defaultLanguage || "en"],
    [snapshot.availableLanguages, snapshot.defaultLanguage]
  );
  const categories = useMemo(
    () => (Array.isArray(snapshot.categories) ? snapshot.categories : []),
    [snapshot.categories]
  );
  const [search, setSearch] = useState("");
  const [vegFilter, setVegFilter] = useState<"all" | "veg" | "nonveg">("all");
  const [activeCategoryId, setActiveCategoryId] = useState<string>(
    categories[0]?.id || ""
  );
  const [selectedLang, setSelectedLang] = useState<string>(
    snapshot.defaultLanguage || "en"
  );
  const [selectedItem, setSelectedItem] = useState<PublishedMenuItem | null>(
    null
  );
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportDetails, setReportDetails] = useState("");
  const [reportDone, setReportDone] = useState(false);

  // FR-ML-02: Remember language choice in device localStorage only
  useEffect(() => {
    if (isPreview) return;
    try {
      const saved = window.localStorage.getItem(
        `menu_lang_${snapshot.restaurantId}`
      );
      if (saved && availableLanguages.includes(saved)) {
        setSelectedLang(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, [isPreview, snapshot.restaurantId, availableLanguages]);

  // FR-PM-08: Non-blocking anonymous scan event on live page load
  useEffect(() => {
    if (isPreview) return;
    const controller = new AbortController();
    fetch("/api/public/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        restaurantId: snapshot.restaurantId,
        menuId: snapshot.menuId,
        tableLabel: tableLabel || null,
      }),
      signal: controller.signal,
    }).catch(() => {});
    return () => controller.abort();
  }, [isPreview, snapshot.restaurantId, snapshot.menuId, tableLabel]);

  const handleLangChange = (lang: string) => {
    setSelectedLang(lang);
    if (!isPreview) {
      try {
        window.localStorage.setItem(`menu_lang_${snapshot.restaurantId}`, lang);
      } catch {
        // ignore
      }
    }
  };

  const isRtl = selectedLang === "ar" || selectedLang === "ur";
  const fontClass =
    theme.fontFamily === "serif"
      ? "font-theme-serif"
      : theme.fontFamily === "display"
        ? "font-theme-display"
        : "font-theme-sans";

  const getCategoryName = (catId: string, fallback: string) => {
    if (selectedLang === snapshot.defaultLanguage) return fallback;
    return (
      snapshot.translations?.[selectedLang]?.categories?.[catId]?.name ||
      fallback
    );
  };

  const getItemText = (item: PublishedMenuItem) => {
    if (selectedLang === snapshot.defaultLanguage) {
      return { name: item.name, description: item.description };
    }
    const tr = snapshot.translations?.[selectedLang]?.items?.[item.id];
    return {
      name: tr?.name || item.name,
      description: tr?.description || item.description,
    };
  };

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categories
      .map((cat) => {
        const items = (Array.isArray(cat.items) ? cat.items : []).filter((item) => {
          if (vegFilter === "veg" && !item.isVeg) return false;
          if (vegFilter === "nonveg" && item.isVeg) return false;
          if (!q) return true;
          const localized = getItemText(item);
          return (
            localized.name.toLowerCase().includes(q) ||
            localized.description.toLowerCase().includes(q) ||
            item.name.toLowerCase().includes(q)
          );
        });
        return { ...cat, items };
      })
      .filter((cat) => cat.items.length > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories, search, vegFilter, selectedLang]);

  const featuredItems = useMemo(() => {
    const all = categories.flatMap((c) => (Array.isArray(c.items) ? c.items : []));
    return all.filter((i) => i.isAvailable).slice(0, 3);
  }, [categories]);

  const isDark = theme.mode === "dark";
  const surfaceBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.035)";
  const borderCol = isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.09)";

  const submitAbuseReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportReason.trim()) return;
    await fetch("/api/public/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        restaurantId: snapshot.restaurantId,
        reason: reportReason,
        details: reportDetails,
      }),
    });
    setReportDone(true);
    setTimeout(() => {
      setReportOpen(false);
      setReportDone(false);
      setReportReason("");
      setReportDetails("");
    }, 1500);
  };

  const renderSection = (sectionId: string, type: string, title?: string) => {
    if (type === "hero") {
      return (
        <section
          key={sectionId}
          className="relative overflow-hidden px-4 pb-5 pt-6"
          style={{
            borderBottom: `1px solid ${borderCol}`,
            background: theme.coverImage
              ? `linear-gradient(to bottom, rgba(0,0,0,0.45), rgba(0,0,0,0.75)), url(${theme.coverImage}) center/cover`
              : `linear-gradient(135deg, ${theme.primaryColor}18, ${theme.secondaryColor}12)`,
            color: theme.coverImage ? "#ffffff" : theme.textColor,
          }}
        >
          <div className="mx-auto max-w-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5">
                {theme.showLogo && snapshot.logoUrl ? (
                  <img
                    src={snapshot.logoUrl}
                    alt={snapshot.restaurantName}
                    className="h-14 w-14 rounded-2xl border border-white/30 object-cover shadow-sm"
                  />
                ) : theme.showLogo ? (
                  <div
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-xl font-bold text-white shadow-sm"
                    style={{ backgroundColor: theme.primaryColor }}
                  >
                    {snapshot.restaurantName.slice(0, 2).toUpperCase()}
                  </div>
                ) : null}
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
                      {snapshot.restaurantName}
                    </h1>
                    {tableLabel && (
                      <span
                        className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-white"
                        style={{ backgroundColor: theme.primaryColor }}
                      >
                        Table {tableLabel}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs opacity-80">{snapshot.menuName}</p>
                </div>
              </div>

              {availableLanguages.length > 1 && (
                <div className="flex items-center gap-1 rounded-xl border px-2 py-1.5 text-xs backdrop-blur-sm" style={{ borderColor: borderCol }}>
                  <Globe className="h-3.5 w-3.5 opacity-75" />
                  <select
                    aria-label="Select menu language"
                    value={selectedLang}
                    onChange={(e) => handleLangChange(e.target.value)}
                    className="bg-transparent font-medium outline-none"
                  >
                    {availableLanguages.map((lang) => (
                      <option
                        key={lang}
                        value={lang}
                        className="bg-white text-stone-900"
                      >
                        {LANGUAGE_LABELS[lang] || lang.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {allMenus && allMenus.length > 1 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {allMenus.map((m) => {
                  const active = m.menuId === snapshot.menuId;
                  return (
                    <button
                      key={m.menuId}
                      type="button"
                      onClick={() => onSelectMenu?.(m.menuId)}
                      className="min-h-[36px] rounded-full px-3.5 py-1.5 text-xs font-semibold transition"
                      style={{
                        backgroundColor: active
                          ? theme.primaryColor
                          : surfaceBg,
                        color: active ? "#ffffff" : theme.textColor,
                      }}
                    >
                      {m.menuName}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      );
    }

    if (type === "featured" && featuredItems.length > 0 && !search) {
      return (
        <section key={sectionId} className="mx-auto max-w-2xl px-4 pt-5">
          <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider opacity-75">
            <Sparkles className="h-3.5 w-3.5" style={{ color: theme.primaryColor }} />
            <span>{title || "Chef's Picks"}</span>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {featuredItems.map((item) => {
              const loc = getItemText(item);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedItem(item)}
                  className="min-w-[180px] max-w-[200px] shrink-0 rounded-2xl border p-3 text-left transition hover:opacity-95"
                  style={{
                    backgroundColor: surfaceBg,
                    borderColor: borderCol,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <VegMark isVeg={item.isVeg} />
                    <span
                      className="text-xs font-bold"
                      style={{ color: theme.primaryColor }}
                    >
                      {formatPrice(item.price, snapshot.currency)}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-1 text-sm font-semibold">
                    {loc.name}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-xs opacity-70">
                    {loc.description || "House specialty"}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      );
    }

    if (type === "menu") {
      return (
        <section key={sectionId} className="mx-auto max-w-2xl px-4 pt-4">
          {/* Search and Veg Filter Controls */}
          <div className="sticky top-0 z-20 -mx-4 px-4 pb-3 pt-2 backdrop-blur-md" style={{ backgroundColor: `${theme.backgroundColor}eb` }}>
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div
                className="flex flex-1 items-center gap-2 rounded-xl border px-3 py-2.5"
                style={{ borderColor: borderCol, backgroundColor: surfaceBg }}
              >
                <Search className="h-4 w-4 opacity-60" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search dishes, drinks..."
                  className="w-full bg-transparent text-sm outline-none placeholder:opacity-60"
                />
              </div>

              {theme.showVegFilter && (
                <div className="flex gap-1.5">
                  {(
                    [
                      { key: "all", label: "All" },
                      { key: "veg", label: "Veg" },
                      { key: "nonveg", label: "Non-Veg" },
                    ] as const
                  ).map((opt) => {
                    const selected = vegFilter === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setVegFilter(opt.key)}
                        className="flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition"
                        style={{
                          borderColor: selected ? theme.primaryColor : borderCol,
                          backgroundColor: selected
                            ? theme.primaryColor
                            : surfaceBg,
                          color: selected ? "#ffffff" : theme.textColor,
                        }}
                      >
                        {opt.key === "veg" && (
                          <Leaf className="h-3.5 w-3.5 text-emerald-500" />
                        )}
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Category Navigation Pills */}
            {filteredCategories.length > 0 && (
              <div className="mt-2.5 flex gap-2 overflow-x-auto pb-1">
                {filteredCategories.map((cat) => {
                  const active = activeCategoryId === cat.id;
                  return (
                    <a
                      key={cat.id}
                      href={`#cat-${cat.id}`}
                      onClick={() => setActiveCategoryId(cat.id)}
                      className="min-h-[36px] shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition"
                      style={{
                        borderColor: active ? theme.primaryColor : borderCol,
                        backgroundColor: active ? theme.primaryColor : "transparent",
                        color: active ? "#ffffff" : theme.textColor,
                      }}
                    >
                      {getCategoryName(cat.id, cat.name)}
                    </a>
                  );
                })}
              </div>
            )}
          </div>

          {/* Categories & Items */}
          {filteredCategories.length === 0 ? (
            <div
              className="my-8 rounded-2xl border p-8 text-center"
              style={{ borderColor: borderCol, backgroundColor: surfaceBg }}
            >
              <UtensilsCrossed className="mx-auto h-8 w-8 opacity-50" />
              <p className="mt-2 text-sm font-semibold">No dishes match your filter</p>
              <p className="mt-1 text-xs opacity-70">
                Try clearing your search or switching dietary filters.
              </p>
            </div>
          ) : (
            <div className="space-y-7 pb-6 pt-2">
              {filteredCategories.map((cat) => (
                <div key={cat.id} id={`cat-${cat.id}`} className="scroll-mt-36">
                  <div className="mb-3 flex items-baseline justify-between border-b pb-1.5" style={{ borderColor: borderCol }}>
                    <h2 className="text-lg font-bold">
                      {getCategoryName(cat.id, cat.name)}
                    </h2>
                    <span className="text-xs opacity-60">
                      {cat.items.length} {cat.items.length === 1 ? "item" : "items"}
                    </span>
                  </div>

                  <div
                    className={
                      theme.layout === "compact"
                        ? "grid grid-cols-1 gap-2 sm:grid-cols-2"
                        : theme.layout === "classic"
                          ? "divide-y"
                          : "space-y-3"
                    }
                    style={{ borderColor: borderCol }}
                  >
                    {cat.items.map((item) => {
                      const loc = getItemText(item);
                      const unavailable = !item.isAvailable;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedItem(item)}
                          className={`flex min-h-[44px] w-full items-start justify-between gap-3 text-left transition ${
                            theme.layout === "classic"
                              ? "py-3.5"
                              : "rounded-2xl border p-3.5"
                          } ${unavailable ? "opacity-55 grayscale-[40%]" : "hover:opacity-95"}`}
                          style={
                            theme.layout === "classic"
                              ? { borderColor: borderCol }
                              : {
                                  backgroundColor: surfaceBg,
                                  borderColor: borderCol,
                                }
                          }
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <VegMark isVeg={item.isVeg} />
                              <h3 className="text-sm font-semibold sm:text-base">
                                {loc.name}
                              </h3>
                              {unavailable && (
                                <span className="rounded-md bg-stone-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide">
                                  Unavailable
                                </span>
                              )}
                            </div>
                            {loc.description && (
                              <p className="mt-1 line-clamp-2 text-xs leading-relaxed opacity-75 sm:text-sm">
                                {loc.description}
                              </p>
                            )}
                            <p
                              className="mt-2 text-sm font-bold"
                              style={{ color: theme.primaryColor }}
                            >
                              {formatPrice(item.price, snapshot.currency)}
                            </p>
                          </div>

                          {item.imageUrl && (
                            <img
                              src={item.imageUrl}
                              alt={loc.name}
                              loading="lazy"
                              className="h-20 w-20 shrink-0 rounded-xl object-cover"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      );
    }

    if (type === "about" && theme.aboutText) {
      return (
        <section key={sectionId} className="mx-auto max-w-2xl px-4 py-4">
          <div
            className="rounded-2xl border p-4"
            style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
          >
            <h3 className="text-sm font-bold">{title || "About Us"}</h3>
            <p className="mt-1 text-xs leading-relaxed opacity-80 sm:text-sm">
              {theme.aboutText}
            </p>
          </div>
        </section>
      );
    }

    if (type === "contact") {
      return (
        <section key={sectionId} className="mx-auto max-w-2xl px-4 py-4">
          <div
            className="rounded-2xl border p-4 text-xs sm:text-sm"
            style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
          >
            <h3 className="font-bold">{title || "Visit & Contact"}</h3>
            <div className="mt-2.5 space-y-2 opacity-85">
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" style={{ color: theme.primaryColor }} />
                <span>{snapshot.address}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0" style={{ color: theme.primaryColor }} />
                <span>{snapshot.contactPhone}</span>
              </div>
              {theme.hoursText && (
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 shrink-0" style={{ color: theme.primaryColor }} />
                  <span>{theme.hoursText}</span>
                </div>
              )}
            </div>
          </div>
        </section>
      );
    }

    return null;
  };

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      className={`min-h-screen pb-10 ${fontClass}`}
      style={{
        backgroundColor: theme.backgroundColor,
        color: theme.textColor,
      }}
    >
      {(Array.isArray(theme.sections) ? theme.sections : [])
        .filter((s) => s.enabled)
        .map((s) => renderSection(s.id, s.type, s.title))}

      <footer className="mx-auto mt-6 max-w-2xl border-t px-4 pt-5 text-center text-xs opacity-65" style={{ borderColor: borderCol }}>
        <p>Powered by MenuPulse QR · Prices in {snapshot.currency} · Order in person at your table</p>
        {!isPreview && (
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="mt-2 inline-flex items-center gap-1 underline hover:opacity-100"
          >
            <Flag className="h-3 w-3" /> Report an issue with this menu
          </button>
        )}
      </footer>

      {/* Item Detail Modal */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
          onClick={() => setSelectedItem(null)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl bg-white p-5 text-stone-900 shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            {selectedItem.imageUrl && (
              <img
                src={selectedItem.imageUrl}
                alt={getItemText(selectedItem).name}
                className="mb-4 h-48 w-full rounded-2xl object-cover"
              />
            )}
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <VegMark isVeg={selectedItem.isVeg} />
                  {!selectedItem.isAvailable && (
                    <span className="rounded bg-stone-200 px-2 py-0.5 text-[11px] font-bold text-stone-700">
                      Currently Unavailable
                    </span>
                  )}
                </div>
                <h3 className="mt-1.5 text-xl font-bold">
                  {getItemText(selectedItem).name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-stone-100 text-stone-600"
                aria-label="Close dish details"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              {getItemText(selectedItem).description ||
                "Freshly prepared by our kitchen."}
            </p>
            <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-4">
              <span className="text-xs font-medium text-stone-500">
                Price (Order at table)
              </span>
              <span
                className="text-lg font-extrabold"
                style={{ color: theme.primaryColor }}
              >
                {formatPrice(
                  selectedItem.price,
                  snapshot.currency as CurrencyCode
                )}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Abuse Report Modal (FR-AD-10) */}
      {reportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setReportOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-5 text-stone-900 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold">Report Menu Content</h3>
            <p className="mt-1 text-xs text-stone-500">
              Help keep MenuPulse safe. Reports are reviewed by our platform team.
            </p>
            {reportDone ? (
              <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
                Thank you. Your report has been logged for admin review.
              </p>
            ) : (
              <form onSubmit={submitAbuseReport} className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700">
                    Reason
                  </label>
                  <input
                    required
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    placeholder="e.g., Misleading pricing or inappropriate content"
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700">
                    Details (optional)
                  </label>
                  <textarea
                    rows={3}
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setReportOpen(false)}
                    className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white"
                  >
                    Submit Report
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function VegMark({ isVeg }: { isVeg: boolean }) {
  return (
    <span
      title={isVeg ? "Vegetarian" : "Non-Vegetarian"}
      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border ${
        isVeg ? "border-emerald-600" : "border-red-600"
      }`}
    >
      <span
        className={`h-2 w-2 rounded-full ${
          isVeg ? "bg-emerald-600" : "bg-red-600"
        }`}
      />
    </span>
  );
}
