"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ExternalLink, Lock, Save, Upload, MapPin, Phone, Clock } from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { useOwner } from "@/components/owner/OwnerContext";
import {
  LoadingSkeleton,
  PageHeader,
  RestaurantContextRequired,
} from "@/components/owner/ui";
import { StatusBadge } from "@/components/StatusBadge";
import { SUPPORTED_CURRENCIES } from "@/lib/currency";
import type { RestaurantRecord } from "@/types/menu";

export default function RestaurantProfilePage() {
  const {
    selectedRestaurantId,
    refreshRestaurants,
    notify,
    notifyError,
  } = useOwner();

  const [record, setRecord] = useState<RestaurantRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [cuisineType, setCuisineType] = useState("");
  const [openingHours, setOpeningHours] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedRestaurantId) {
      setRecord(null);
      return;
    }
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/restaurants/${selectedRestaurantId}`);
        if (res.ok) {
          const data = await res.json();
          if (!active) return;
          const r: RestaurantRecord = data.restaurant;
          setRecord(r);
          setName(r.name);
          setSlug(r.slug);
          setDescription(r.description || "");
          setCuisineType(r.cuisine_type || "");
          setOpeningHours(r.opening_hours || "");
          setAddress(r.address);
          setPhone(r.contact_phone);
          setEmail(r.contact_email);
          setCurrency(r.currency);
          setLogoUrl(r.logo_url);
          setCoverUrl(r.cover_image_url || null);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [selectedRestaurantId]);

  const handleUpload = async (file: File, kind: "logo" | "cover") => {
    if (kind === "logo") setUploadingLogo(true);
    else setUploadingCover(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        notifyError(data.error || "Image upload failed.");
      } else if (kind === "logo") {
        setLogoUrl(data.url);
        notify("Logo uploaded. Click Save Changes to apply.");
      } else {
        setCoverUrl(data.url);
        notify("Cover image uploaded. Click Save Changes to apply.");
      }
    } finally {
      if (kind === "logo") setUploadingLogo(false);
      else setUploadingCover(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!record) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/restaurants/${record.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          slug: record.slug_locked ? undefined : slug,
          description: description.trim() || null,
          cuisine_type: cuisineType.trim() || null,
          opening_hours: openingHours.trim() || null,
          address,
          contact_phone: phone,
          contact_email: email,
          currency,
          logo_url: logoUrl,
          cover_image_url: coverUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notifyError(data.error || "Failed to save profile.");
      } else {
        setRecord(data.restaurant);
        setSlug(data.restaurant.slug);
        await refreshRestaurants();
        notify("Restaurant profile updated.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <OwnerShell
      breadcrumb={[
        { label: "My Business" },
        { label: "Restaurant Profile" },
      ]}
    >
      <PageHeader
        title="Restaurant Profile"
        subtitle="Manage business details, contact information, location, and public listing assets."
        actions={
          record && record.status === "approved" ? (
            <Link
              href={`/m/${record.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
            >
              View Public Menu <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          ) : null
        }
      />

      {!selectedRestaurantId ? (
        <RestaurantContextRequired featureName="Restaurant Profile" />
      ) : loading || !record ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleSave} className="space-y-6 lg:col-span-8">
            {/* Basic Information */}
            <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm space-y-4">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
                Basic Information
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-stone-700">
                    Restaurant Name *
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700">
                    Cuisine / Type
                  </label>
                  <input
                    value={cuisineType}
                    onChange={(e) => setCuisineType(e.target.value)}
                    placeholder="e.g. Indian Bistro, Cafe"
                    className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-stone-700">
                    Opening Hours
                  </label>
                  <input
                    value={openingHours}
                    onChange={(e) => setOpeningHours(e.target.value)}
                    placeholder="Daily 11:00 AM – 11:00 PM"
                    className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700">
                    Currency
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-brand-500"
                  >
                    {SUPPORTED_CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            {/* Contact & Location */}
            <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm space-y-4">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
                Contact & Location
              </h2>
              <div>
                <label className="block text-xs font-bold text-stone-700">
                  Full Street Address *
                </label>
                <textarea
                  required
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-stone-700">
                    Contact Phone *
                  </label>
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700">
                    Contact Email *
                  </label>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
                  />
                </div>
              </div>
            </section>

            {/* Public Listing & Media */}
            <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm space-y-4">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
                Public Listing & Media
              </h2>
              <div>
                <label className="block text-xs font-bold text-stone-700">
                  Public URL Slug
                </label>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="rounded-xl bg-stone-100 px-3 py-2 font-mono text-xs text-stone-500">
                    /m/
                  </span>
                  <input
                    value={slug}
                    disabled={Boolean(record.slug_locked)}
                    onChange={(e) => setSlug(e.target.value)}
                    className="flex-1 rounded-xl border border-stone-200 px-3.5 py-2 font-mono text-sm disabled:bg-stone-50 disabled:text-stone-500"
                  />
                </div>
                {Boolean(record.slug_locked) && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-stone-500">
                    <Lock className="h-3.5 w-3.5" /> Slug is locked because QR
                    codes have already been generated for this location.
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-stone-700">
                    Logo Image
                  </label>
                  <div className="mt-2 flex items-center gap-3">
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt="Logo"
                        className="h-14 w-14 rounded-xl border border-stone-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-dashed border-stone-300 text-[10px] text-stone-400">
                        No logo
                      </div>
                    )}
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingLogo ? "Uploading..." : "Upload"}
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
                    Cover Image
                  </label>
                  <div className="mt-2 flex items-center gap-3">
                    {coverUrl ? (
                      <img
                        src={coverUrl}
                        alt="Cover"
                        className="h-14 w-20 rounded-xl border border-stone-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-14 w-20 items-center justify-center rounded-xl border border-dashed border-stone-300 text-[10px] text-stone-400">
                        No cover
                      </div>
                    )}
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingCover ? "Uploading..." : "Upload"}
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
            </section>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save Profile Changes"}
              </button>
            </div>
          </form>

          {/* System-managed & Public Preview */}
          <div className="space-y-5 lg:col-span-4">
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-stone-500">
                System-Managed Status
              </h3>
              <p className="mt-1 text-[11px] text-stone-500">
                These fields are controlled by platform administration.
              </p>
              <div className="mt-4 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-stone-500">Approval Status</span>
                  <StatusBadge status={record.status} />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-stone-500">Short Code</span>
                  <code className="rounded bg-stone-100 px-2 py-0.5 font-bold text-stone-800">
                    /q/{record.short_code}
                  </code>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-stone-500">Subscription</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      record.subscription_active !== 0 &&
                      record.subscription_active !== false
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    {record.subscription_active !== 0 &&
                    record.subscription_active !== false
                      ? "Active"
                      : "Paused"}
                  </span>
                </div>
              </div>
              {record.review_notes && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <strong>Admin Notes:</strong> {record.review_notes}
                </div>
              )}
            </div>

            {/* Public Card Preview */}
            <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
              <div className="relative h-24 overflow-hidden bg-gradient-to-br from-brand-500 to-amber-500">
                {coverUrl && (
                  <img
                    src={coverUrl}
                    alt="Cover preview"
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
              <div className="relative z-10 p-4">
                <div className="-mt-11 mb-2.5 flex items-end gap-3">
                  {logoUrl ? (
                    <img
                      src={logoUrl}
                      alt="Logo preview"
                      className="h-14 w-14 rounded-2xl border-4 border-white bg-white object-cover shadow-md"
                    />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-4 border-white bg-stone-900 text-sm font-extrabold text-white shadow-md">
                      {(name || "R").slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>
                <p className="text-sm font-extrabold text-stone-900">
                  {name || "Restaurant Name"}
                </p>
                {cuisineType && (
                  <p className="text-[11px] font-semibold text-brand-700">
                    {cuisineType}
                  </p>
                )}
                {description && (
                  <p className="mt-1.5 text-xs text-stone-600 line-clamp-2">
                    {description}
                  </p>
                )}
                <div className="mt-3 space-y-1 border-t border-stone-100 pt-3 text-[11px] text-stone-500">
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 shrink-0" /> {address || "Address"}
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 shrink-0" /> {phone || "Phone"}
                  </p>
                  {openingHours && (
                    <p className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 shrink-0" /> {openingHours}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </OwnerShell>
  );
}
