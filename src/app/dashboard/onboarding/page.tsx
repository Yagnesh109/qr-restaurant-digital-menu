"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Upload, Store } from "lucide-react";
import { DashboardHeader } from "@/components/DashboardHeader";
import { SUPPORTED_CURRENCIES } from "@/lib/currency";
import { restaurantUrl } from "@/lib/url-mask";
import { slugifyRestaurantName } from "@/lib/validation";

export default function OnboardingPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const previewSlug = name ? slugifyRestaurantName(name) : "your-restaurant";

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Logo upload failed.");
      } else {
        setLogoUrl(data.url);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/restaurants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          address,
          contact_phone: phone,
          contact_email: email,
          currency,
          logo_url: logoUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to submit restaurant.");
      } else {
        router.push(restaurantUrl(data.restaurant.id));
      }
    } catch {
      setError("Network error.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-stone-50">
      <DashboardHeader title="MenuPulse Onboarding" />

      <main className="w-full px-4 py-8 sm:px-6 lg:px-8">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-600 hover:text-stone-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
        </Link>

        <div className="mt-6 grid items-start gap-10 lg:grid-cols-12">
          {/* Left Column: Intro & Steps */}
          <div className="lg:col-span-5 lg:pt-2">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-100 text-brand-600">
              <Store className="h-5 w-5" />
            </div>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-stone-900">
              Create restaurant profile
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              Submit your details for quick admin verification. Once approved,
              you can build menus and download QR codes.
            </p>

            <div className="mt-8 space-y-5">
              <div className="flex items-start gap-3.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
                  1
                </span>
                <div>
                  <p className="text-sm font-bold text-stone-900">
                    Submit your profile
                  </p>
                  <p className="mt-0.5 text-xs text-stone-500">
                    Fill in the form. It takes about two minutes.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-stone-300 bg-white text-xs font-bold text-stone-600">
                  2
                </span>
                <div>
                  <p className="text-sm font-bold text-stone-900">
                    Admin verification
                  </p>
                  <p className="mt-0.5 text-xs text-stone-500">
                    We review your details and approve your listing.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-stone-300 bg-white text-xs font-bold text-stone-600">
                  3
                </span>
                <div>
                  <p className="text-sm font-bold text-stone-900">
                    Build menus &amp; QR codes
                  </p>
                  <p className="mt-0.5 text-xs text-stone-500">
                    Go live and let guests scan to order.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Form Card */}
          <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8 lg:col-span-7">
            {error && (
              <div className="mb-5 rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* RESTAURANT */}
              <div className="space-y-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
                  Restaurant
                </p>

                <div>
                  <label className="block text-xs font-bold text-stone-700">
                    Restaurant / Cafe name *
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Spice Garden"
                    className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
                  />
                  <p className="mt-1.5 text-xs text-stone-500">
                    Public menu URL:{" "}
                    <span className="font-mono font-semibold text-brand-700">
                      /m/{previewSlug}
                    </span>
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700">
                    Full street address *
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
              </div>

              {/* CONTACT */}
              <div className="space-y-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
                  Contact
                </p>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-stone-700">
                      Contact phone *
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
                      Contact email *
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

              {/* MENU SETTINGS */}
              <div className="space-y-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
                  Menu Settings
                </p>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-stone-700">
                      Menu currency *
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

                  <div>
                    <label className="block text-xs font-bold text-stone-700">
                      Restaurant logo
                    </label>
                    <div className="mt-1.5 flex items-center gap-3">
                      {logoUrl && (
                        <img
                          src={logoUrl}
                          alt="Restaurant logo preview"
                          className="h-12 w-12 shrink-0 rounded-xl border border-stone-200 bg-stone-50 object-cover"
                        />
                      )}
                      <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 px-3.5 py-2.5 text-xs font-semibold text-stone-600 hover:bg-stone-50">
                        <Upload className="h-4 w-4" />
                        <span>
                          {uploading
                            ? "Uploading..."
                            : logoUrl
                              ? "Logo uploaded ✓ (Change)"
                              : "Upload logo"}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleLogoUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <p className="mt-1.5 text-[11px] text-stone-500">
                      JPG, PNG or WebP, max 5 MB
                    </p>
                  </div>
                </div>
              </div>

              <div className="border-t border-stone-100 pt-5">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-brand-600 py-3 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {submitting
                    ? "Submitting for approval..."
                    : "Submit for admin approval"}
                </button>
                <p className="mt-2.5 text-center text-xs text-stone-500">
                  Fields marked * are required.
                </p>
              </div>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
