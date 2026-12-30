"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Store,
  Upload,
} from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { useOwner } from "@/components/owner/OwnerContext";
import { PageHeader } from "@/components/owner/ui";
import { SUPPORTED_CURRENCIES } from "@/lib/currency";
import { restaurantUrl } from "@/lib/url-mask";
import { slugifyRestaurantName } from "@/lib/validation";

const STEPS = [
  { id: 1, title: "Business Details" },
  { id: 2, title: "Location & Contact" },
  { id: 3, title: "Branding & Review" },
];

export default function OnboardingPage() {
  const { refreshRestaurants, setSelectedRestaurantId, notify } = useOwner();
  const [step, setStep] = useState(1);

  const [name, setName] = useState("");
  const [customSlug, setCustomSlug] = useState("");
  const [description, setDescription] = useState("");
  const [cuisineType, setCuisineType] = useState("");
  const [openingHours, setOpeningHours] = useState("");
  const [currency, setCurrency] = useState("INR");

  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");

  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<{
    id: string;
    name: string;
    slug: string;
    status: string;
  } | null>(null);

  const previewSlug = customSlug.trim()
    ? slugifyRestaurantName(customSlug)
    : name
      ? slugifyRestaurantName(name)
      : "your-restaurant";

  const uploadImage = async (
    file: File,
    kind: "logo" | "cover"
  ) => {
    setError(null);
    if (kind === "logo") setUploadingLogo(true);
    else setUploadingCover(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Upload failed.");
      } else if (kind === "logo") {
        setLogoUrl(data.url);
      } else {
        setCoverUrl(data.url);
      }
    } catch {
      setError("Network error while uploading image.");
    } finally {
      if (kind === "logo") setUploadingLogo(false);
      else setUploadingCover(false);
    }
  };

  const validateStep = (targetStep: number): boolean => {
    setError(null);
    if (targetStep >= 2) {
      if (name.trim().length < 2) {
        setError("Restaurant name must be at least 2 characters.");
        return false;
      }
    }
    if (targetStep >= 3) {
      if (address.trim().length < 5) {
        setError("Full street address is required (at least 5 characters).");
        return false;
      }
      if (phone.trim().length < 7) {
        setError("Please enter a valid contact phone number.");
        return false;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setError("Please enter a valid contact email address.");
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (validateStep(step + 1)) setStep((s) => Math.min(3, s + 1));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep(3)) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/restaurants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          slug: customSlug.trim() || undefined,
          description: description.trim() || null,
          cuisine_type: cuisineType.trim() || null,
          opening_hours: openingHours.trim() || null,
          address: address.trim(),
          contact_phone: phone.trim(),
          contact_email: email.trim(),
          currency,
          logo_url: logoUrl,
          cover_image_url: coverUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to submit restaurant.");
      } else {
        setCreated(data.restaurant);
        setSelectedRestaurantId(data.restaurant.id);
        await refreshRestaurants();
        notify("Restaurant application submitted for review.");
      }
    } catch {
      setError("Network error.");
    } finally {
      setSubmitting(false);
    }
  };

  if (created) {
    return (
      <OwnerShell
        breadcrumb={[
          { label: "My Business" },
          { label: "Add Restaurant" },
        ]}
      >
        <div className="mx-auto max-w-xl rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-stone-900">
            Application Submitted
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            <strong>{created.name}</strong> has been created with status{" "}
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
              {created.status.replace("_", " ").toUpperCase()}
            </span>
          </p>
          <p className="mt-2 text-xs text-stone-500">
            Public menu URL reserved: <code>/m/{created.slug}</code>. Menus and
            QR codes unlock once a MenuPulse admin approves your restaurant.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href={restaurantUrl(created.id)}
              className="rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-700"
            >
              View Application Status
            </Link>
            <Link
              href="/dashboard"
              className="rounded-xl border border-stone-200 px-5 py-2.5 text-xs font-bold text-stone-700 hover:bg-stone-50"
            >
              Back to Dashboard
            </Link>
          </div>
        </div>
      </OwnerShell>
    );
  }

  return (
    <OwnerShell
      breadcrumb={[
        { label: "My Business" },
        { label: "Add Restaurant" },
      ]}
    >
      <PageHeader
        title="Add Restaurant"
        subtitle="Submit your business details in three quick steps for admin verification."
        actions={
          <Link
            href="/dashboard/restaurants"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> My Restaurants
          </Link>
        }
      />

      {/* Stepper */}
      <div className="mb-6 grid grid-cols-3 gap-3">
        {STEPS.map((s) => {
          const done = step > s.id;
          const active = step === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                if (s.id < step || validateStep(s.id)) setStep(s.id);
              }}
              className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition ${
                active
                  ? "border-brand-500 bg-brand-50/50"
                  : done
                    ? "border-emerald-200 bg-emerald-50/40"
                    : "border-stone-200 bg-white"
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  active
                    ? "bg-brand-600 text-white"
                    : done
                      ? "bg-emerald-600 text-white"
                      : "bg-stone-100 text-stone-500"
                }`}
              >
                {done ? <Check className="h-4 w-4" /> : s.id}
              </span>
              <span className="truncate text-xs font-bold text-stone-900">
                {s.title}
              </span>
            </button>
          );
        })}
      </div>

      <form
        onSubmit={handleSubmit}
        className="mx-auto max-w-3xl rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8"
      >
        {error && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-stone-900">
              <Store className="h-4 w-4 text-brand-600" /> Business Details
            </h2>
            <div>
              <label className="block text-xs font-bold text-stone-700">
                Restaurant / Cafe Name *
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Spice Garden"
                className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700">
                Preferred URL Slug (optional)
              </label>
              <input
                value={customSlug}
                onChange={(e) => setCustomSlug(e.target.value)}
                placeholder={slugifyRestaurantName(name || "spice-garden")}
                className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 font-mono text-sm outline-none focus:border-brand-500"
              />
              <p className="mt-1 text-xs text-stone-500">
                Public menu URL preview:{" "}
                <span className="font-mono font-semibold text-brand-700">
                  /m/{previewSlug}
                </span>
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-stone-700">
                  Cuisine / Type
                </label>
                <input
                  value={cuisineType}
                  onChange={(e) => setCuisineType(e.target.value)}
                  placeholder="e.g. North Indian, Cafe, Bakery"
                  className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700">
                  Menu Currency *
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
                >
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700">
                Opening Hours
              </label>
              <input
                value={openingHours}
                onChange={(e) => setOpeningHours(e.target.value)}
                placeholder="e.g. Daily 11:00 AM – 11:00 PM"
                className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700">
                Short Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tell diners what makes your restaurant special..."
                className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-base font-extrabold text-stone-900">
              Location & Contact Details
            </h2>
            <div>
              <label className="block text-xs font-bold text-stone-700">
                Full Street Address *
              </label>
              <textarea
                required
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Shop 12, Main Market, New Delhi 110001"
                className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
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
                  placeholder="+91 98765 43210"
                  className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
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
                  placeholder="hello@spicegarden.in"
                  className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
                />
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <h2 className="text-base font-extrabold text-stone-900">
              Branding & Review Before Submitting
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-stone-700">
                  Restaurant Logo (optional)
                </label>
                <div className="mt-1.5 flex items-center gap-3">
                  {logoUrl && (
                    <img
                      src={logoUrl}
                      alt="Logo preview"
                      className="h-12 w-12 rounded-xl border border-stone-200 object-cover"
                    />
                  )}
                  <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 px-3 py-2.5 text-xs font-semibold text-stone-600 hover:bg-stone-50">
                    <Upload className="h-4 w-4" />
                    <span>
                      {uploadingLogo
                        ? "Uploading..."
                        : logoUrl
                          ? "Change logo"
                          : "Upload logo"}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) uploadImage(f, "logo");
                      }}
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700">
                  Cover Image (optional)
                </label>
                <div className="mt-1.5 flex items-center gap-3">
                  {coverUrl && (
                    <img
                      src={coverUrl}
                      alt="Cover preview"
                      className="h-12 w-16 rounded-xl border border-stone-200 object-cover"
                    />
                  )}
                  <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 px-3 py-2.5 text-xs font-semibold text-stone-600 hover:bg-stone-50">
                    <Upload className="h-4 w-4" />
                    <span>
                      {uploadingCover
                        ? "Uploading..."
                        : coverUrl
                          ? "Change cover"
                          : "Upload cover"}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) uploadImage(f, "cover");
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Review Summary */}
            <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4 text-xs space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                Review Summary
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <span className="text-stone-500">Name: </span>
                  <strong className="text-stone-900">{name}</strong>
                </div>
                <div>
                  <span className="text-stone-500">Slug: </span>
                  <code className="font-semibold text-brand-700">
                    /m/{previewSlug}
                  </code>
                </div>
                <div>
                  <span className="text-stone-500">Currency: </span>
                  <strong className="text-stone-900">{currency}</strong>
                </div>
                <div>
                  <span className="text-stone-500">Cuisine: </span>
                  <strong className="text-stone-900">
                    {cuisineType || "Not specified"}
                  </strong>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-stone-500">Address: </span>
                  <strong className="text-stone-900">{address}</strong>
                </div>
                <div>
                  <span className="text-stone-500">Phone: </span>
                  <strong className="text-stone-900">{phone}</strong>
                </div>
                <div>
                  <span className="text-stone-500">Email: </span>
                  <strong className="text-stone-900">{email}</strong>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step Controls */}
        <div className="mt-8 flex items-center justify-between border-t border-stone-100 pt-5">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-4 py-2.5 text-xs font-bold text-stone-700 hover:bg-stone-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
          ) : (
            <span />
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-stone-800"
            >
              Continue <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-brand-600 px-6 py-2.5 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Submit Application"}
            </button>
          )}
        </div>
      </form>
    </OwnerShell>
  );
}
