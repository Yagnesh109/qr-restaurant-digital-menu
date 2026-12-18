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
  UtensilsCrossed,
} from "lucide-react";
import { formatPrice } from "@/lib/currency";
import { getMenuUiStrings } from "@/lib/i18n";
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
  onAddToCart?: (item: PublishedMenuItem) => void;
  cartQuantities?: Record<string, number>;
  onUpdateQuantity?: (itemId: string, delta: number) => void;
}

const LANGUAGE_LABELS: Record<string, string> = {
  en: "English",
  hi: "हिन्दी (Hindi)",
};

export function PublicMenuRenderer({
  snapshot,
  allMenus,
  onSelectMenu,
  tableLabel,
  isPreview = false,
  onAddToCart,
  cartQuantities,
  onUpdateQuantity,
}: PublicMenuRendererProps) {
  const { theme } = snapshot;
  const [search, setSearch] = useState("");
  const [vegFilter, setVegFilter] = useState<"all" | "veg" | "nonveg">("all");
  const [activeCategoryId, setActiveCategoryId] = useState<string>("all");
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
  const [dynamicTranslations, setDynamicTranslations] = useState<
    Record<string, Record<string, string>>
  >({});

  const selectableLanguages = useMemo(() => {
    return ["en", "hi"];
  }, []);

  // FR-ML-02: Remember language choice in device localStorage only
  useEffect(() => {
    if (isPreview) return;
    try {
      const saved = window.localStorage.getItem(
        `menu_lang_${snapshot.restaurantId}`
      );
      if (saved && selectableLanguages.includes(saved)) {
        setSelectedLang(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, [isPreview, snapshot.restaurantId, selectableLanguages]);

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
  const fontClass = "font-theme-sans";
  const ui = getMenuUiStrings(selectedLang);

  // Translate any missing menu texts (categories, items, menu name, about, hours, section titles)
  useEffect(() => {
    if (selectedLang === snapshot.defaultLanguage) return;
    const savedCat = snapshot.translations?.[selectedLang]?.categories || {};
    const savedItem = snapshot.translations?.[selectedLang]?.items || {};
    const existingDynamic = dynamicTranslations[selectedLang] || {};

    const missing = new Set<string>();
    const addIfMissing = (text: string | undefined | null) => {
      const trimmed = text?.trim();
      if (trimmed && !existingDynamic[trimmed]) {
        missing.add(trimmed);
      }
    };

    addIfMissing(snapshot.menuName);
    addIfMissing(theme.aboutText);
    addIfMissing(theme.hoursText);
    for (const sec of theme.sections) {
      if (sec.enabled && sec.title) addIfMissing(sec.title);
    }
    for (const cat of snapshot.categories) {
      if (!savedCat[cat.id]?.name) addIfMissing(cat.name);
      for (const item of cat.items) {
        const tr = savedItem[item.id];
        if (!tr?.name) addIfMissing(item.name);
        if (item.description && !tr?.description) {
          addIfMissing(item.description);
        }
      }
    }

    if (missing.size === 0) return;

    const texts = Array.from(missing);
    const controller = new AbortController();
    fetch("/api/public/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetLang: selectedLang,
        sourceLang: snapshot.defaultLanguage || "en",
        texts,
      }),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || !Array.isArray(data.translations)) return;
        setDynamicTranslations((prev) => {
          const nextForLang = { ...(prev[selectedLang] || {}) };
          texts.forEach((orig, idx) => {
            const translated = data.translations[idx];
            if (typeof translated === "string" && translated.trim()) {
              nextForLang[orig] = translated;
            }
          });
          return { ...prev, [selectedLang]: nextForLang };
        });
      })
      .catch(() => {});

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedLang, snapshot]);

  const translateDynamic = (text: string | undefined | null) => {
    if (!text) return "";
    if (selectedLang === snapshot.defaultLanguage) return text;
    return dynamicTranslations[selectedLang]?.[text.trim()] || text;
  };

  const getCategoryName = (catId: string, fallback: string) => {
    if (selectedLang === snapshot.defaultLanguage) return fallback;
    return (
      snapshot.translations?.[selectedLang]?.categories?.[catId]?.name ||
      translateDynamic(fallback)
    );
  };

  const getItemText = (item: PublishedMenuItem) => {
    if (selectedLang === snapshot.defaultLanguage) {
      return { name: item.name, description: item.description };
    }
    const tr = snapshot.translations?.[selectedLang]?.items?.[item.id];
    return {
      name: tr?.name || translateDynamic(item.name),
      description: tr?.description || translateDynamic(item.description),
    };
  };

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snapshot.categories
      .map((cat) => {
        const items = cat.items.filter((item) => {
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
  }, [snapshot.categories, search, vegFilter, selectedLang]);

  const isDark = theme.mode === "dark";
  const surfaceBg = isDark ? "rgba(255,255,255,0.07)" : "#ffffff";
  const borderCol = isDark ? "rgba(255,255,255,0.12)" : "rgba(231,229,228,0.95)";
  const cardShadow = isDark
    ? "0 4px 16px rgba(0,0,0,0.25)"
    : "0 1px 3px rgba(28,25,23,0.05), 0 1px 2px rgba(28,25,23,0.03)";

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
          className="relative overflow-hidden px-4 pb-5 pt-5"
          style={{
            borderBottom: `1px solid ${borderCol}`,
            background: theme.coverImage
              ? `linear-gradient(to bottom, rgba(0,0,0,0.45), rgba(0,0,0,0.75)), url(${theme.coverImage}) center/cover`
              : `linear-gradient(135deg, ${theme.primaryColor}20 0%, ${theme.secondaryColor}14 55%, ${theme.backgroundColor} 100%)`,
            color: theme.coverImage ? "#ffffff" : theme.textColor,
          }}
        >
          <div className="w-full sm:px-2 lg:px-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider opacity-70">
                  {ui.digitalMenu}
                </p>
                <h2 className="mt-0.5 text-lg font-extrabold tracking-tight sm:text-xl">
                  {translateDynamic(snapshot.menuName)}
                </h2>
              </div>
              {tableLabel && (
                <span
                  className="rounded-full px-3 py-1 text-xs font-semibold text-white shadow-sm"
                  style={{ backgroundColor: theme.primaryColor }}
                >
                  {ui.table} {tableLabel}
                </span>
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

    const visibleCategories =
      activeCategoryId === "all"
        ? filteredCategories
        : filteredCategories.filter((cat) => cat.id === activeCategoryId);

    if (type === "menu") {
      return (
        <section key={sectionId} className="w-full px-4 pt-4 sm:px-6 lg:px-8">
          {/* Search and Veg Filter Controls */}
          <div
            className="sticky top-[57px] z-20 -mx-4 px-4 pt-3 backdrop-blur-md"
            style={{ backgroundColor: `${theme.backgroundColor}f0` }}
          >
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div
                className="flex flex-1 items-center gap-2 rounded-full border px-3.5 py-2"
                style={{
                  borderColor: borderCol,
                  backgroundColor: surfaceBg,
                  boxShadow: cardShadow,
                }}
              >
                <Search className="h-4 w-4 shrink-0 opacity-55" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={ui.searchPlaceholder}
                  className="w-full bg-transparent text-sm outline-none placeholder:opacity-55"
                />
              </div>

              {theme.showVegFilter && (
                <div
                  className="inline-flex shrink-0 items-center rounded-full border p-1"
                  style={{
                    borderColor: borderCol,
                    backgroundColor: isDark
                      ? "rgba(255,255,255,0.04)"
                      : "rgba(0,0,0,0.04)",
                  }}
                >
                  {(
                    [
                      { key: "all", label: ui.all },
                      { key: "veg", label: ui.veg },
                      { key: "nonveg", label: ui.nonVeg },
                    ] as const
                  ).map((opt) => {
                    const selected = vegFilter === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setVegFilter(opt.key)}
                        className="flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-all"
                        style={{
                          backgroundColor: selected ? surfaceBg : "transparent",
                          color: selected
                            ? opt.key === "veg"
                              ? "#059669"
                              : opt.key === "nonveg"
                                ? "#dc2626"
                                : theme.primaryColor
                            : theme.textColor,
                          opacity: selected ? 1 : 0.65,
                          boxShadow: selected ? cardShadow : undefined,
                        }}
                      >
                        {opt.key === "veg" && (
                          <Leaf className="h-3 w-3 text-emerald-600" />
                        )}
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Minimal Underline Category Tabs */}
            {filteredCategories.length > 0 && (
              <div
                className="no-scrollbar mt-3 flex gap-5 overflow-x-auto border-b"
                style={{ borderColor: borderCol }}
              >
                <button
                  type="button"
                  onClick={() => setActiveCategoryId("all")}
                  className="relative shrink-0 whitespace-nowrap pb-2.5 text-xs tracking-wide transition-colors sm:text-sm"
                  style={{
                    color:
                      activeCategoryId === "all"
                        ? theme.primaryColor
                        : theme.textColor,
                    fontWeight: activeCategoryId === "all" ? 700 : 500,
                    opacity: activeCategoryId === "all" ? 1 : 0.6,
                  }}
                >
                  {ui.all}
                  {activeCategoryId === "all" && (
                    <span
                      className="absolute inset-x-0 bottom-0 h-0.5 rounded-full"
                      style={{ backgroundColor: theme.primaryColor }}
                    />
                  )}
                </button>
                {filteredCategories.map((cat) => {
                  const active = activeCategoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveCategoryId(cat.id)}
                      className="relative shrink-0 whitespace-nowrap pb-2.5 text-xs tracking-wide transition-colors sm:text-sm"
                      style={{
                        color: active ? theme.primaryColor : theme.textColor,
                        fontWeight: active ? 700 : 500,
                        opacity: active ? 1 : 0.6,
                      }}
                    >
                      {getCategoryName(cat.id, cat.name)}
                      {active && (
                        <span
                          className="absolute inset-x-0 bottom-0 h-0.5 rounded-full"
                          style={{ backgroundColor: theme.primaryColor }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Categories & Items */}
          {visibleCategories.length === 0 ? (
            <div
              className="my-8 rounded-2xl border p-8 text-center"
              style={{ borderColor: borderCol, backgroundColor: surfaceBg }}
            >
              <UtensilsCrossed className="mx-auto h-8 w-8 opacity-50" />
              <p className="mt-2 text-sm font-semibold">{ui.noDishesTitle}</p>
              <p className="mt-1 text-xs opacity-70">
                {ui.noDishesSubtitle}
              </p>
            </div>
          ) : (
            <div className="space-y-7 pb-6 pt-2">
              {visibleCategories.map((cat) => (
                <div key={cat.id} id={`cat-${cat.id}`} className="scroll-mt-36">
                  <div className="mb-3 flex items-center justify-between border-b pb-2" style={{ borderColor: borderCol }}>
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-5 w-1 rounded-full"
                        style={{ backgroundColor: theme.primaryColor }}
                      />
                      <h2 className="text-lg font-extrabold tracking-tight">
                        {getCategoryName(cat.id, cat.name)}
                      </h2>
                    </div>
                    <span
                      className="rounded-full px-2.5 py-0.5 text-xs font-semibold opacity-75"
                      style={{ backgroundColor: surfaceBg, border: `1px solid ${borderCol}` }}
                    >
                      {cat.items.length}{" "}
                      {cat.items.length === 1 ? ui.itemSingular : ui.itemPlural}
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
                          className={`flex min-h-[44px] w-full items-start justify-between gap-3 text-left transition-all ${
                            theme.layout === "classic"
                              ? "py-3.5"
                              : "rounded-2xl border p-4"
                          } ${unavailable ? "opacity-55 grayscale-[40%]" : "hover:-translate-y-0.5 hover:shadow-md"}`}
                          style={
                            theme.layout === "classic"
                              ? { borderColor: borderCol }
                              : {
                                  backgroundColor: surfaceBg,
                                  borderColor: borderCol,
                                  boxShadow: cardShadow,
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
                                  {ui.unavailable}
                                </span>
                              )}
                            </div>
                            {loc.description && (
                              <p className="mt-1 line-clamp-2 text-xs leading-relaxed opacity-75 sm:text-sm">
                                {loc.description}
                              </p>
                            )}
                            <div className="mt-2 flex items-center gap-3">
                              <p
                                className="font-sans text-base font-bold leading-none tracking-normal tabular-nums"
                                style={{ color: theme.primaryColor }}
                              >
                                {formatPrice(item.price, snapshot.currency)}
                              </p>
                              {onAddToCart && item.isAvailable && !isPreview && (() => {
                                const qty = cartQuantities?.[item.id] ?? 0;
                                if (qty > 0 && onUpdateQuantity) {
                                  return (
                                    <div
                                      onClick={(e) => e.stopPropagation()}
                                      className="inline-flex items-center gap-1.5 rounded-lg px-1.5 py-0.5 text-xs font-semibold text-white shadow-sm"
                                      style={{ backgroundColor: theme.primaryColor }}
                                    >
                                      <span
                                        role="button"
                                        tabIndex={0}
                                        aria-label={`Decrease ${loc.name} quantity`}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onUpdateQuantity(item.id, -1);
                                        }}
                                        onKeyDown={(e) => {
                                          if (e.key === "Enter" || e.key === " ") {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            onUpdateQuantity(item.id, -1);
                                          }
                                        }}
                                        className="flex h-5 w-5 cursor-pointer items-center justify-center rounded transition-colors hover:bg-black/15 active:scale-95"
                                      >
                                        -
                                      </span>
                                      <span className="min-w-[1.25rem] text-center tabular-nums">
                                        {qty}
                                      </span>
                                      <span
                                        role="button"
                                        tabIndex={0}
                                        aria-label={`Increase ${loc.name} quantity`}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onUpdateQuantity(item.id, 1);
                                        }}
                                        onKeyDown={(e) => {
                                          if (e.key === "Enter" || e.key === " ") {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            onUpdateQuantity(item.id, 1);
                                          }
                                        }}
                                        className="flex h-5 w-5 cursor-pointer items-center justify-center rounded transition-colors hover:bg-black/15 active:scale-95"
                                      >
                                        +
                                      </span>
                                    </div>
                                  );
                                }
                                return (
                                  <span
                                    role="button"
                                    tabIndex={0}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onAddToCart(item);
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        onAddToCart(item);
                                      }
                                    }}
                                    className="rounded-lg px-2.5 py-1 text-xs font-semibold text-white shadow-sm transition-transform active:scale-95"
                                    style={{ backgroundColor: theme.primaryColor }}
                                  >
                                    + Add
                                  </span>
                                );
                              })()}
                            </div>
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
        <section key={sectionId} className="w-full px-4 py-4 sm:px-6 lg:px-8">
          <div
            className="rounded-2xl border p-4"
            style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
          >
            <h3 className="text-sm font-bold">
              {title ? translateDynamic(title) : ui.aboutUs}
            </h3>
            <p className="mt-1 text-xs leading-relaxed opacity-80 sm:text-sm">
              {translateDynamic(theme.aboutText)}
            </p>
          </div>
        </section>
      );
    }

    if (type === "contact") {
      return (
        <section key={sectionId} className="w-full px-4 py-4 sm:px-6 lg:px-8">
          <div
            className="rounded-2xl border p-4 text-xs sm:text-sm"
            style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
          >
            <h3 className="font-bold">
              {title ? translateDynamic(title) : ui.visitAndContact}
            </h3>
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
                  <span>{translateDynamic(theme.hoursText)}</span>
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
      {/* Sticky Menu Navbar with Hotel Logo & Hotel Name */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          borderColor: borderCol,
          backgroundColor: `${theme.backgroundColor}f2`,
        }}
      >
        <div className="flex w-full items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            {snapshot.logoUrl ? (
              <img
                src={snapshot.logoUrl}
                alt={snapshot.restaurantName}
                className="h-9 w-9 shrink-0 rounded-xl border object-cover shadow-sm"
                style={{ borderColor: borderCol }}
              />
            ) : (
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold text-white shadow-sm"
                style={{ backgroundColor: theme.primaryColor }}
              >
                {snapshot.restaurantName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <h1 className="truncate text-base font-extrabold tracking-tight sm:text-lg">
              {snapshot.restaurantName}
            </h1>
          </div>

          <div
            className="flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs"
            style={{ borderColor: borderCol, backgroundColor: surfaceBg }}
          >
            <Globe className="h-3.5 w-3.5 opacity-75" />
            <select
              aria-label={ui.selectLanguage}
              value={selectedLang}
              onChange={(e) => handleLangChange(e.target.value)}
              className="bg-transparent font-medium outline-none"
            >
              {selectableLanguages.map((lang) => (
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
        </div>
      </header>

      {theme.sections
        .filter((s) => s.enabled)
        .map((s) => renderSection(s.id, s.type, s.title))}

      <footer className="mt-6 w-full border-t px-4 pt-5 text-center text-xs opacity-65 sm:px-6 lg:px-8" style={{ borderColor: borderCol }}>
        <p>{ui.footerNote(snapshot.currency)}</p>
        {!isPreview && (
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="mt-2 inline-flex items-center gap-1 underline hover:opacity-100"
          >
            <Flag className="h-3 w-3" /> {ui.reportIssue}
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
                      {ui.currentlyUnavailable}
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
                aria-label={ui.closeDishDetails}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              {getItemText(selectedItem).description || ui.freshlyPrepared}
            </p>
            <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-4">
              <span className="text-xs font-medium text-stone-500">
                {ui.priceOrderAtTable}
              </span>
              <span
                className="font-sans text-xl font-bold tracking-normal tabular-nums"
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
            <h3 className="text-lg font-bold">{ui.reportTitle}</h3>
            <p className="mt-1 text-xs text-stone-500">
              {ui.reportSubtitle}
            </p>
            {reportDone ? (
              <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
                {ui.reportThanks}
              </p>
            ) : (
              <form onSubmit={submitAbuseReport} className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700">
                    {ui.reportReasonLabel}
                  </label>
                  <input
                    required
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    placeholder={ui.reportReasonPlaceholder}
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700">
                    {ui.reportDetailsLabel}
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
                    {ui.cancel}
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white"
                  >
                    {ui.submitReport}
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
