"use client";

import { useEffect, useState } from "react";
import { Save, Upload } from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { useOwner } from "@/components/owner/OwnerContext";
import {
  LoadingSkeleton,
  PageHeader,
  RestaurantContextRequired,
} from "@/components/owner/ui";

export default function RestaurantBrandingPage() {
  const {
    selectedRestaurant,
    selectedRestaurantId,
    refreshRestaurants,
    notify,
    notifyError,
  } = useOwner();

  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [cuisineType, setCuisineType] = useState("");
  const [openingHours, setOpeningHours] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<"logo" | "cover" | null>(null);

  useEffect(() => {
    if (!selectedRestaurantId) return;
    let active = true;
    setLoading(true);
    fetch(`/api/restaurants/${selectedRestaurantId}/branding`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.branding) {
          setLogoUrl(d.branding.logo_url);
          setCoverUrl(d.branding.cover_image_url);
          setDescription(d.branding.description || "");
          setCuisineType(d.branding.cuisine_type || "");
          setOpeningHours(d.branding.opening_hours || "");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedRestaurantId]);

  const handleUpload = async (file: File, kind: "logo" | "cover") => {
    setUploading(kind);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) notifyError(data.error || "Upload failed.");
      else if (kind === "logo") setLogoUrl(data.url);
      else setCoverUrl(data.url);
    } finally {
      setUploading(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRestaurantId) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/restaurants/${selectedRestaurantId}/branding`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          logo_url: logoUrl,
          cover_image_url: coverUrl,
          description: description.trim() || null,
          cuisine_type: cuisineType.trim() || null,
          opening_hours: openingHours.trim() || null,
        }),
      });
      if (res.ok) {
        await refreshRestaurants();
        notify("Restaurant branding saved.");
      } else {
        const d = await res.json().catch(() => ({}));
        notifyError(d.error || "Failed to save branding.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <OwnerShell
      breadcrumb={[
        { label: "Customization" },
        { label: "Restaurant Branding" },
      ]}
    >
      <PageHeader
        title="Restaurant Branding"
        subtitle="Manage your restaurant logo, cover banner, tagline, and public presentation."
      />

      {!selectedRestaurantId ? (
        <RestaurantContextRequired featureName="Restaurant Branding" />
      ) : loading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSave}
            className="space-y-5 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm lg:col-span-7"
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-stone-700">
                  Logo Image
                </label>
                <div className="mt-2 flex items-center gap-3">
                  {logoUrl ? (
                    <img
                      src={logoUrl}
                      alt="Logo"
                      className="h-16 w-16 rounded-2xl border border-stone-200 object-cover"
                    />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-dashed border-stone-300 text-[10px] text-stone-400">
                      No logo
                    </div>
                  )}
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50">
                    <Upload className="h-3.5 w-3.5" />
                    {uploading === "logo" ? "Uploading..." : "Upload Logo"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUpload(f, "logo");
                      }}
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700">
                  Cover Banner
                </label>
                <div className="mt-2 flex items-center gap-3">
                  {coverUrl ? (
                    <img
                      src={coverUrl}
                      alt="Cover"
                      className="h-16 w-24 rounded-2xl border border-stone-200 object-cover"
                    />
                  ) : (
                    <div className="flex h-16 w-24 items-center justify-center rounded-2xl border border-dashed border-stone-300 text-[10px] text-stone-400">
                      No cover
                    </div>
                  )}
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50">
                    <Upload className="h-3.5 w-3.5" />
                    {uploading === "cover" ? "Uploading..." : "Upload Cover"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUpload(f, "cover");
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700">
                Cuisine / Category
              </label>
              <input
                value={cuisineType}
                onChange={(e) => setCuisineType(e.target.value)}
                placeholder="e.g. Modern Indian, Artisan Coffee"
                className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700">
                Opening Hours
              </label>
              <input
                value={openingHours}
                onChange={(e) => setOpeningHours(e.target.value)}
                placeholder="Daily 11:00 AM – 11:00 PM"
                className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700">
                Brand Story / Description
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : "Save Branding"}
            </button>
          </form>

          {/* Preview */}
          <div className="lg:col-span-5">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-stone-500">
              Brand Header Preview
            </p>
            <div className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm">
              <div className="relative h-36 overflow-hidden bg-gradient-to-br from-brand-500 to-amber-500">
                {coverUrl && (
                  <img
                    src={coverUrl}
                    alt="Cover preview"
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
              <div className="relative z-10 p-5">
                <div className="-mt-12 mb-3 flex items-end gap-3">
                  {logoUrl ? (
                    <img
                      src={logoUrl}
                      alt="Logo preview"
                      className="h-16 w-16 rounded-2xl border-4 border-white bg-white object-cover shadow-md"
                    />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl border-4 border-white bg-stone-900 text-base font-extrabold text-white shadow-md">
                      {(selectedRestaurant?.name || "R").slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>
                <h2 className="text-lg font-extrabold text-stone-900">
                  {selectedRestaurant?.name}
                </h2>
                {cuisineType && (
                  <p className="text-xs font-bold text-brand-700">{cuisineType}</p>
                )}
                <p className="mt-2 text-xs leading-relaxed text-stone-600">
                  {description || "Your restaurant story will appear here."}
                </p>
                {openingHours && (
                  <p className="mt-3 border-t border-stone-100 pt-3 text-[11px] font-semibold text-stone-500">
                    {openingHours}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </OwnerShell>
  );
}
