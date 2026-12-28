"use client";

import { useEffect, useState } from "react";
import { Palette, CheckCircle2 } from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { useOwner } from "@/components/owner/OwnerContext";
import {
  ConfirmDialog,
  EmptyState,
  LoadingSkeleton,
  PageHeader,
  RestaurantContextRequired,
} from "@/components/owner/ui";
import type { MenuRecord, TemplateRecord, ThemeSettings } from "@/types/menu";

export default function MenuThemesPage() {
  const { selectedRestaurant, selectedRestaurantId, notify, notifyError } = useOwner();
  const [templates, setTemplates] = useState<
    Array<TemplateRecord & { settings: ThemeSettings }>
  >([]);
  const [menus, setMenus] = useState<MenuRecord[]>([]);
  const [menuId, setMenuId] = useState("");
  const [loading, setLoading] = useState(true);
  const [applyTarget, setApplyTarget] = useState<
    (TemplateRecord & { settings: ThemeSettings }) | null
  >(null);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    fetch("/api/templates")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.templates) setTemplates(d.templates);
      })
      .finally(() => setLoading(false));
  }, []);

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

  const handleApply = async () => {
    if (!applyTarget || !menuId) return;
    setApplying(true);
    try {
      const res = await fetch("/api/themes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          menuId,
          templateId: applyTarget.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notifyError(data.error || "Could not apply theme.");
      } else {
        notify(`Applied "${applyTarget.name}" theme to menu.`);
        setApplyTarget(null);
      }
    } finally {
      setApplying(false);
    }
  };

  return (
    <OwnerShell
      breadcrumb={[{ label: "Menu Management" }, { label: "Menu Themes" }]}
    >
      <PageHeader
        title="Menu Themes"
        subtitle="Preview and apply curated MenuPulse platform themes to your menus."
        actions={
          menus.length > 0 ? (
            <select
              value={menuId}
              onChange={(e) => setMenuId(e.target.value)}
              aria-label="Target menu"
              className="rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-bold text-stone-800"
            >
              {menus.map((m) => (
                <option key={m.id} value={m.id}>
                  Apply to: {m.name}
                </option>
              ))}
            </select>
          ) : null
        }
      />

      {!selectedRestaurantId ? (
        <RestaurantContextRequired featureName="Menu Themes" />
      ) : loading ? (
        <LoadingSkeleton rows={3} />
      ) : templates.length === 0 ? (
        <EmptyState
          icon={<Palette className="h-6 w-6" />}
          title="No platform themes available"
          description="Curated themes added by MenuPulse administrators will appear here."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {templates.map((tpl) => {
            const s = tpl.settings;
            return (
              <div
                key={tpl.id}
                className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition hover:border-stone-300"
              >
                {/* Live Mini Preview */}
                <div
                  className="p-5 border-b border-stone-100"
                  style={{
                    backgroundColor: s.backgroundColor,
                    color: s.textColor,
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white"
                      style={{ backgroundColor: s.primaryColor }}
                    >
                      {tpl.category_tag}
                    </span>
                    <span className="text-[10px] font-semibold uppercase opacity-70">
                      {s.mode} · {s.layout}
                    </span>
                  </div>
                  <p className="mt-3 text-base font-extrabold">{tpl.name}</p>
                  <div className="mt-3 space-y-1.5">
                    <div
                      className="h-2.5 w-3/4 rounded-full opacity-25"
                      style={{ backgroundColor: s.textColor }}
                    />
                    <div className="flex items-center gap-2 pt-1">
                      <span
                        className="h-6 w-16 rounded-lg"
                        style={{ backgroundColor: s.primaryColor }}
                      />
                      <span
                        className="h-6 w-16 rounded-lg opacity-80"
                        style={{ backgroundColor: s.secondaryColor }}
                      />
                    </div>
                  </div>
                </div>

                <div className="p-5">
                  <p className="text-xs text-stone-600 line-clamp-2">
                    {tpl.description}
                  </p>
                  <div className="mt-3 flex items-center gap-1.5">
                    {[s.backgroundColor, s.primaryColor, s.secondaryColor, s.textColor].map(
                      (color, i) => (
                        <span
                          key={i}
                          title={color}
                          className="h-4 w-4 rounded-full border border-black/10"
                          style={{ backgroundColor: color }}
                        />
                      )
                    )}
                    <span className="ml-auto text-[10px] font-semibold uppercase text-stone-400">
                      {s.fontFamily} font
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={!menuId}
                    onClick={() => setApplyTarget(tpl)}
                    className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white hover:bg-stone-800 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {menuId ? "Apply Theme" : "Create a menu first"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(applyTarget)}
        title={`Apply "${applyTarget?.name}" Theme?`}
        message={`This will replace the current theme colors and layout for the selected menu in ${selectedRestaurant?.name}. Platform theme templates remain unchanged.`}
        confirmLabel="Apply Theme"
        loading={applying}
        onConfirm={handleApply}
        onCancel={() => setApplyTarget(null)}
      />
    </OwnerShell>
  );
}
