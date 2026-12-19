"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Palette,
  Paintbrush,
  Sparkles,
  Plus,
  Eye,
  Copy,
  Power,
  Smartphone,
  Monitor,
  ShieldCheck,
  Save,
} from "lucide-react";
import {
  AdminStatusBadge,
  ConfirmDialog,
  EmptyState,
  LoadingSkeleton,
  useToast,
} from "@/components/admin/AdminUI";

type CustomTab = "templates" | "themes" | "branding";

interface TemplateSettings {
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  backgroundColor?: string;
  textColor?: string;
  mode?: "light" | "dark";
  layout?: "classic" | "cards" | "compact";
  font?: "sans" | "serif" | "display";
}

interface TemplateRow {
  id: string;
  name: string;
  category_tag: string;
  description: string;
  is_active: number | boolean;
  default_theme_settings?: string | Record<string, unknown>;
  settings?: TemplateSettings;
}

function getTplColors(tpl: TemplateRow) {
  const s = tpl.settings || {};
  const isDark = s.mode === "dark";
  return {
    primary: s.primaryColor || s.accentColor || "#2563EB",
    secondary: s.secondaryColor || "#06B6D4",
    bg: s.backgroundColor || (isDark ? "#0F172A" : "#FFFFFF"),
    surface: isDark ? "#1E293B" : "#F8FAFC",
    text: s.textColor || (isDark ? "#F8FAFC" : "#0F172A"),
    muted: isDark ? "#94A3B8" : "#64748B",
    isDark,
    fontClass: s.font === "serif" ? "font-serif" : "font-sans",
  };
}

function TemplateVisualPreview({
  tpl,
  large = false,
}: {
  tpl: TemplateRow;
  large?: boolean;
}) {
  const c = getTplColors(tpl);
  const sampleItems = [
    { name: "Signature Dish", price: "₹320", desc: "Chef's special preparation" },
    { name: "Classic Starter", price: "₹190", desc: "Freshly made to order" },
    ...(large
      ? [
          { name: "House Beverage", price: "₹140", desc: "Chilled artisanal drink" },
          { name: "Warm Dessert", price: "₹210", desc: "Served with cream" },
        ]
      : []),
  ];

  return (
    <div
      className={`w-full overflow-hidden border border-slate-200/70 ${c.fontClass} ${
        large ? "rounded-2xl shadow-xl" : "h-44 rounded-t-2xl"
      }`}
      style={{ backgroundColor: c.bg, color: c.text }}
    >
      {/* Top Banner */}
      <div
        className={`flex items-center justify-between text-white ${large ? "px-6 py-5" : "px-3.5 py-2.5"}`}
        style={{ background: `linear-gradient(135deg, ${c.primary}, ${c.secondary})` }}
      >
        <div className="min-w-0">
          <p className={`truncate font-bold ${large ? "text-xl" : "text-xs"}`}>{tpl.name}</p>
          <p className={`truncate opacity-85 ${large ? "text-xs" : "text-[9px]"}`}>
            {tpl.category_tag}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full bg-white/20 font-semibold ${
            large ? "px-3 py-1 text-xs" : "px-2 py-0.5 text-[9px]"
          }`}
        >
          Live Menu
        </span>
      </div>

      {/* Category Chips */}
      <div className={`flex gap-1.5 ${large ? "px-6 pt-4 pb-2" : "px-3.5 pt-2.5 pb-1.5"}`}>
        {["Starters", "Mains", "Drinks"].map((cat, idx) => (
          <span
            key={cat}
            className={`rounded-full font-semibold ${large ? "px-3 py-1 text-xs" : "px-2 py-0.5 text-[8px]"}`}
            style={{
              backgroundColor: idx === 0 ? c.primary : c.surface,
              color: idx === 0 ? "#FFFFFF" : c.muted,
            }}
          >
            {cat}
          </span>
        ))}
      </div>

      {/* Sample Items */}
      <div className={`${large ? "grid gap-3 px-6 pb-6 pt-2 sm:grid-cols-2" : "space-y-1.5 px-3.5 pb-3 pt-1"}`}>
        {sampleItems.map((item) => (
          <div
            key={item.name}
            className={`flex items-center justify-between rounded-xl border ${
              large ? "p-3.5" : "px-2.5 py-1.5"
            }`}
            style={{
              backgroundColor: c.surface,
              borderColor: c.isDark ? "#334155" : "#E2E8F0",
            }}
          >
            <div className="min-w-0">
              <p className={`truncate font-semibold ${large ? "text-sm" : "text-[10px]"}`}>
                {item.name}
              </p>
              {large && (
                <p className="mt-0.5 truncate text-xs" style={{ color: c.muted }}>
                  {item.desc}
                </p>
              )}
            </div>
            <span
              className={`ml-2 shrink-0 font-bold ${large ? "text-sm" : "text-[10px]"}`}
              style={{ color: c.primary }}
            >
              {item.price}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

const DEFAULT_THEMES = [
  { id: "ocean", name: "Ocean Breeze", primary: "#0284C7", secondary: "#06B6D4", font: "Inter", active: true },
  { id: "midnight", name: "Midnight Luxe", primary: "#0B1228", secondary: "#6366F1", font: "Georgia", active: true },
  { id: "emerald", name: "Fresh Garden", primary: "#059669", secondary: "#34D399", font: "Inter", active: true },
  { id: "sunset", name: "Warm Bistro", primary: "#EA580C", secondary: "#F59E0B", font: "Georgia", active: false },
];

export default function CustomizationCenterPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<CustomTab>("templates");
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [previewTpl, setPreviewTpl] = useState<TemplateRow | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [tplForm, setTplForm] = useState({
    name: "",
    categoryTag: "Casual Dining",
    description: "",
    primaryColor: "#2563EB",
    mode: "light" as "light" | "dark",
    layout: "cards" as "classic" | "cards" | "compact",
  });

  // Theme Editor State
  const [themeEditor, setThemeEditor] = useState({
    name: "Ocean Breeze",
    primary: "#2563EB",
    secondary: "#06B6D4",
    font: "sans",
    buttonStyle: "rounded-xl",
    cardStyle: "shadow",
    viewport: "mobile" as "desktop" | "mobile",
  });

  // Platform Branding State
  const [branding, setBranding] = useState({
    name: "MenuPulse",
    tagline: "Smart QR Digital Menus for Modern Restaurants",
    primary: "#2563EB",
    secondary: "#06B6D4",
    font: "Inter",
  });

  const loadTemplates = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/templates");
      if (res.ok) {
        const data = await res.json();
        setTemplates(data.templates || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const handleCreateTemplate = async () => {
    if (tplForm.name.trim().length < 2) {
      toast.warning("Name required", "Enter a template name.");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/admin/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: tplForm.name.trim(),
          category_tag: tplForm.categoryTag.trim() || "General",
          description: tplForm.description.trim() || "Custom restaurant menu template.",
          default_theme_settings: {
            primaryColor: tplForm.primaryColor,
            mode: tplForm.mode,
            layout: tplForm.layout,
            font: "sans",
          },
        }),
      });
      if (!res.ok) {
        toast.error("Failed to create template");
        return;
      }
      toast.success("Template created");
      setCreateOpen(false);
      setTplForm({ name: "", categoryTag: "Casual Dining", description: "", primaryColor: "#2563EB", mode: "light", layout: "cards" });
      await loadTemplates();
    } finally {
      setCreating(false);
    }
  };

  const handleDuplicateTemplate = async (tpl: TemplateRow) => {
    const res = await fetch("/api/admin/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: `${tpl.name} Copy`,
        category_tag: tpl.category_tag,
        description: tpl.description,
        default_theme_settings: tpl.settings || { primaryColor: "#2563EB", mode: "light", layout: "cards", font: "sans" },
      }),
    });
    if (res.ok) {
      toast.success("Template duplicated");
      await loadTemplates();
    } else {
      toast.error("Failed to duplicate template");
    }
  };

  const handleToggleTemplate = async (tpl: TemplateRow) => {
    const nextActive = !(tpl.is_active === 1 || tpl.is_active === true);
    const res = await fetch("/api/admin/templates", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: tpl.id, is_active: nextActive }),
    });
    if (res.ok) {
      toast.success(nextActive ? "Template activated" : "Template deactivated");
      await loadTemplates();
    } else {
      toast.error("Failed to update template status");
    }
  };

  const tabs: Array<{ key: CustomTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { key: "templates", label: "Menu Templates", icon: Palette },
    { key: "themes", label: "Menu Themes", icon: Paintbrush },
    { key: "branding", label: "Platform Branding", icon: Sparkles },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Customization Center
          </h2>
          <p className="text-xs text-slate-500">
            Control owner-facing menu templates/themes and MenuPulse platform branding.
          </p>
        </div>
        {activeTab === "templates" && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#06B6D4] via-[#2563EB] to-[#6366F1] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95"
          >
            <Plus className="h-4 w-4" /> Create Template
          </button>
        )}
      </div>

      {/* Three Visible Horizontal Tabs */}
      <div
        role="tablist"
        aria-label="Customization sections"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={`flex flex-1 min-w-[170px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all ${
                active
                  ? "bg-gradient-to-r from-[#06B6D4] via-[#2563EB] to-[#6366F1] text-white shadow-md shadow-blue-600/20"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ==================== TAB 1: MENU TEMPLATES ==================== */}
      {activeTab === "templates" && (
        loading ? (
          <LoadingSkeleton rows={4} />
        ) : templates.length === 0 ? (
          <EmptyState icon={<Palette className="h-8 w-8" />} title="No menu templates yet" />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {templates.map((tpl) => {
              const isActive = tpl.is_active === 1 || tpl.is_active === true;
              return (
                <div
                  key={tpl.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => setPreviewTpl(tpl)}
                    aria-label={`Preview ${tpl.name}`}
                    className="group relative block w-full text-left focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500"
                  >
                    <TemplateVisualPreview tpl={tpl} />
                    <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-900/0 text-xs font-semibold text-white opacity-0 transition-all group-hover:bg-slate-900/35 group-hover:opacity-100">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900/80 px-3 py-1.5 shadow">
                        <Eye className="h-3.5 w-3.5" /> Click to enlarge preview
                      </span>
                    </span>
                  </button>
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-bold text-slate-900">{tpl.name}</h3>
                      <AdminStatusBadge
                        status={isActive ? "active" : "inactive"}
                        label={isActive ? "Active" : "Inactive"}
                      />
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs text-slate-600">{tpl.description}</p>
                    <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => setPreviewTpl(tpl)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Eye className="h-3 w-3" /> Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateTemplate(tpl)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Copy className="h-3 w-3" /> Duplicate
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleTemplate(tpl)}
                        className={`ml-auto inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                          isActive
                            ? "bg-rose-50 text-rose-700 hover:bg-rose-100"
                            : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        }`}
                      >
                        <Power className="h-3 w-3" /> {isActive ? "Deactivate" : "Activate"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* ==================== TAB 2: MENU THEMES ==================== */}
      {activeTab === "themes" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="grid grid-cols-2 gap-3">
              {DEFAULT_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() =>
                    setThemeEditor((prev) => ({
                      ...prev,
                      name: t.name,
                      primary: t.primary,
                      secondary: t.secondary,
                    }))
                  }
                  className="rounded-xl border border-slate-200 bg-white p-3.5 text-left shadow-sm transition-all hover:border-blue-300"
                >
                  <div className="mb-2 flex items-center gap-1.5">
                    <span className="h-5 w-5 rounded-full" style={{ backgroundColor: t.primary }} />
                    <span className="h-5 w-5 rounded-full" style={{ backgroundColor: t.secondary }} />
                  </div>
                  <p className="text-xs font-bold text-slate-900">{t.name}</p>
                  <p className="text-[10px] text-slate-500">{t.font}</p>
                </button>
              ))}
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs shadow-sm">
              <h3 className="text-sm font-semibold text-slate-900">Theme Editor</h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Primary Color</label>
                  <input
                    type="color"
                    value={themeEditor.primary}
                    onChange={(e) => setThemeEditor((p) => ({ ...p, primary: e.target.value }))}
                    className="h-9 w-full cursor-pointer rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Secondary Color</label>
                  <input
                    type="color"
                    value={themeEditor.secondary}
                    onChange={(e) => setThemeEditor((p) => ({ ...p, secondary: e.target.value }))}
                    className="h-9 w-full cursor-pointer rounded-lg border border-slate-200"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Font Style</label>
                <select
                  value={themeEditor.font}
                  onChange={(e) => setThemeEditor((p) => ({ ...p, font: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="sans">Sans-serif (Modern)</option>
                  <option value="serif">Serif (Editorial)</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => toast.success("Theme preset preview updated")}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#06B6D4] via-[#2563EB] to-[#6366F1] px-4 py-2 text-xs font-semibold text-white"
              >
                <Save className="h-3.5 w-3.5" /> Apply Theme Preview
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Live Preview</h3>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setThemeEditor((p) => ({ ...p, viewport: "mobile" }))}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 ${themeEditor.viewport === "mobile" ? "bg-white font-semibold shadow-sm" : "text-slate-500"}`}
                >
                  <Smartphone className="h-3.5 w-3.5" /> Mobile
                </button>
                <button
                  type="button"
                  onClick={() => setThemeEditor((p) => ({ ...p, viewport: "desktop" }))}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 ${themeEditor.viewport === "desktop" ? "bg-white font-semibold shadow-sm" : "text-slate-500"}`}
                >
                  <Monitor className="h-3.5 w-3.5" /> Desktop
                </button>
              </div>
            </div>

            <div className="flex justify-center rounded-xl bg-slate-100 p-6">
              <div
                className={`overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg transition-all ${
                  themeEditor.viewport === "mobile" ? "w-72" : "w-full max-w-xl"
                } ${themeEditor.font === "serif" ? "font-serif" : "font-sans"}`}
              >
                <div className="p-4 text-white" style={{ background: `linear-gradient(135deg, ${themeEditor.primary}, ${themeEditor.secondary})` }}>
                  <p className="text-sm font-bold">{themeEditor.name}</p>
                  <p className="text-[11px] opacity-85">Sample Restaurant Menu</p>
                </div>
                <div className="space-y-2.5 p-4">
                  <div className="flex items-center justify-between rounded-xl border border-slate-100 p-3">
                    <div>
                      <p className="text-xs font-bold text-slate-900">Signature Paneer Tikka</p>
                      <p className="text-[11px] text-slate-500">Char-grilled starter</p>
                    </div>
                    <span className="text-xs font-bold" style={{ color: themeEditor.primary }}>₹320</span>
                  </div>
                  <button
                    type="button"
                    className="w-full rounded-xl py-2 text-xs font-semibold text-white"
                    style={{ backgroundColor: themeEditor.primary }}
                  >
                    Add to Order
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: PLATFORM BRANDING ==================== */}
      {activeTab === "branding" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-xs shadow-sm lg:col-span-6">
            <h3 className="text-sm font-semibold text-slate-900">
              MenuPulse Platform Identity
            </h3>
            <p className="text-xs text-slate-500">
              Controls MenuPulse&apos;s own platform identity (not individual restaurant menus).
            </p>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Platform Name</label>
              <input
                type="text"
                value={branding.name}
                onChange={(e) => setBranding((b) => ({ ...b, name: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Tagline</label>
              <input
                type="text"
                value={branding.tagline}
                onChange={(e) => setBranding((b) => ({ ...b, tagline: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Primary Brand Color</label>
                <input
                  type="color"
                  value={branding.primary}
                  onChange={(e) => setBranding((b) => ({ ...b, primary: e.target.value }))}
                  className="h-9 w-full cursor-pointer rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Secondary Color</label>
                <input
                  type="color"
                  value={branding.secondary}
                  onChange={(e) => setBranding((b) => ({ ...b, secondary: e.target.value }))}
                  className="h-9 w-full cursor-pointer rounded-lg border border-slate-200"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => toast.success("Platform branding saved (session preview)")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#06B6D4] via-[#2563EB] to-[#6366F1] px-4 py-2 text-xs font-semibold text-white"
            >
              <Save className="h-3.5 w-3.5" /> Save Branding
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-6">
            <h3 className="mb-3 text-sm font-semibold text-slate-900">Branding Live Preview</h3>
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#0B1228] p-6 text-white">
              <div className="flex items-center gap-3">
                <span
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-md"
                  style={{ background: `linear-gradient(135deg, ${branding.secondary}, ${branding.primary})` }}
                >
                  <ShieldCheck className="h-6 w-6" />
                </span>
                <div>
                  <p className="text-lg font-bold tracking-tight">{branding.name}</p>
                  <p className="text-xs text-sky-300">{branding.tagline}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Large Full-Screen Template Preview Modal */}
      {previewTpl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${previewTpl.name} large preview`}
          onClick={() => setPreviewTpl(null)}
          className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
              <div className="min-w-0">
                <h3 className="truncate text-lg font-bold text-slate-900">{previewTpl.name}</h3>
                <p className="truncate text-xs text-slate-500">
                  {previewTpl.category_tag} • {previewTpl.description}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <AdminStatusBadge status={previewTpl.is_active ? "active" : "inactive"} />
                <button
                  type="button"
                  onClick={() => setPreviewTpl(null)}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Close
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto bg-slate-100 p-6 sm:p-8">
              <TemplateVisualPreview tpl={previewTpl} large />
            </div>
          </div>
        </div>
      )}

      {/* Create Template Dialog */}
      <ConfirmDialog
        open={createOpen}
        title="Create Menu Template"
        description="Add a new template that restaurant owners can choose when building menus."
        confirmLabel="Create Template"
        loading={creating}
        onConfirm={handleCreateTemplate}
        onCancel={() => setCreateOpen(false)}
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Template Name</label>
            <input
              type="text"
              value={tplForm.name}
              onChange={(e) => setTplForm((f) => ({ ...f, name: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Category</label>
            <input
              type="text"
              value={tplForm.categoryTag}
              onChange={(e) => setTplForm((f) => ({ ...f, categoryTag: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Description</label>
            <textarea
              rows={3}
              value={tplForm.description}
              onChange={(e) => setTplForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 p-2.5 text-sm"
            />
          </div>
        </div>
      </ConfirmDialog>
    </div>
  );
}
