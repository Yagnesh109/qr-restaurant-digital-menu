"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Upload, Store } from "lucide-react";
import { DashboardHeader } from "@/components/DashboardHeader";
import { SUPPORTED_CURRENCIES } from "@/lib/currency";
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
        router.push(`/dashboard/restaurants/${data.restaurant.id}`);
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

      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-600 hover:text-stone-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
        </Link>

        <div className="mt-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-2.5">
            <Store className="h-6 w-6 text-brand-600" />
            <h1 className="text-2xl font-extrabold">Create Restaurant Profile</h1>
          </div>
          <p className="mt-1 text-sm text-stone-600">
            Submit your restaurant details for quick admin verification. Once
            approved, you can build menus and download QR codes.
          </p>

          {error && (
            <div className="mt-4 rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-bold text-stone-700">
                Restaurant / Cafe Name *
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Spice Garden"
                className="mt-1 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm"
              />
              <p className="mt-1 text-xs text-stone-500">
                Public Menu URL:{" "}
                <span className="font-mono font-semibold text-brand-700">
                  /m/{previewSlug}
                </span>
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700">
                Full Street Address *
              </label>
              <textarea
                required
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Shop 12, Main Market, New Delhi 110001"
                className="mt-1 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm"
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
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm"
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
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-stone-700">
                  Menu Currency *
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm"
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
                  Restaurant Logo (JPG/PNG/WebP, max 5 MB)
                </label>
                <label className="mt-1 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 px-3.5 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-50">
                  <Upload className="h-4 w-4" />
                  <span>
                    {uploading
                      ? "Uploading..."
                      : logoUrl
                        ? "Logo uploaded ✓ (Change)"
                        : "Upload Logo"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 w-full rounded-xl bg-brand-600 py-3 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {submitting ? "Submitting for Approval..." : "Submit for Admin Approval"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
