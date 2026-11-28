"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Plus,
  Store,
  ArrowRight,
  ExternalLink,
  AlertTriangle,
  UserCog,
  BarChart2,
} from "lucide-react";
import { DashboardHeader } from "@/components/DashboardHeader";
import { StatusBadge } from "@/components/StatusBadge";

interface OwnerUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  verified: boolean;
}

interface RestaurantRow {
  id: string;
  name: string;
  slug: string;
  short_code: string;
  address: string;
  currency: string;
  status: string;
  review_notes: string | null;
  menu_count: number;
  published_menu_count: number;
  scan_count: number;
}

export default function OwnerDashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<OwnerUser | null>(null);
  const [restaurants, setRestaurants] = useState<RestaurantRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [profileOpen, setProfileOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      const meRes = await fetch("/api/auth/me");
      if (!meRes.ok) {
        router.push("/auth/login");
        return;
      }
      const meData = await meRes.json();
      if (meData.user.role === "admin") {
        router.push("/admin");
        return;
      }
      setUser(meData.user);
      setEditName(meData.user.name);
      setEditPhone(meData.user.phone);

      const rRes = await fetch("/api/restaurants");
      if (rRes.ok) {
        const rData = await rRes.json();
        setRestaurants(rData.restaurants || []);
      }
      setLoading(false);
    };
    load();
  }, [router]);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: editName, phone: editPhone }),
    });
    if (res.ok) {
      const d = await res.json();
      setUser(d.user);
      setProfileMsg("Profile updated.");
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-50 text-sm text-stone-500">
        Loading your workspace...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <DashboardHeader title="MenuPulse Owner" userEmail={user?.email} />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {user && !user.verified && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
              <span>
                Your account is not verified yet. Verify your OTP before submitting a
                restaurant for approval.
              </span>
            </div>
            <Link
              href="/auth/verify"
              className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700"
            >
              Verify OTP Now
            </Link>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-stone-900">
              Welcome back, {user?.name}
            </h1>
            <p className="mt-1 text-sm text-stone-600">
              Manage your restaurants, digital menus, themes, and QR codes.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => setProfileOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-100"
            >
              <UserCog className="h-4 w-4" />
              Account Settings
            </button>
            <Link
              href="/dashboard/onboarding"
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-brand-700"
            >
              <Plus className="h-4 w-4" />
              Add Restaurant
            </Link>
          </div>
        </div>

        {profileOpen && (
          <form
            onSubmit={handleProfileSave}
            className="mt-6 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
          >
            <h2 className="text-base font-bold">Owner Account Profile</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-stone-600">
                  Name
                </label>
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600">
                  Phone
                </label>
                <input
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex items-end gap-2">
                <button
                  type="submit"
                  className="rounded-xl bg-stone-900 px-4 py-2 text-sm font-bold text-white"
                >
                  Save Profile
                </button>
                {profileMsg && (
                  <span className="text-xs font-semibold text-emerald-700">
                    {profileMsg}
                  </span>
                )}
              </div>
            </div>
          </form>
        )}

        {/* Restaurants Grid */}
        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {restaurants.length === 0 ? (
            <div className="col-span-full rounded-3xl border-2 border-dashed border-stone-300 bg-white p-12 text-center">
              <Store className="mx-auto h-10 w-10 text-stone-400" />
              <h2 className="mt-3 text-lg font-bold">No restaurants yet</h2>
              <p className="mt-1 text-sm text-stone-600">
                Create your first restaurant profile to submit for approval.
              </p>
              <Link
                href="/dashboard/onboarding"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white"
              >
                <Plus className="h-4 w-4" /> Create Restaurant Profile
              </Link>
            </div>
          ) : (
            restaurants.map((r) => (
              <div
                key={r.id}
                className="flex flex-col justify-between rounded-3xl border border-stone-200 bg-white p-6 shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-lg font-extrabold text-stone-900">
                      {r.name}
                    </h2>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="mt-1 text-xs text-stone-500">{r.address}</p>
                  <p className="mt-2 font-mono text-xs text-stone-600">
                    /m/{r.slug} · Code: {r.short_code}
                  </p>

                  {r.status === "changes_required" && r.review_notes && (
                    <div className="mt-3 rounded-xl border border-orange-200 bg-orange-50 p-3 text-xs text-orange-900">
                      <strong>Admin Note:</strong> {r.review_notes}
                    </div>
                  )}

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-stone-50 p-3 text-center text-xs">
                    <div>
                      <p className="font-bold text-stone-900">{r.menu_count}</p>
                      <p className="text-stone-500">Menus</p>
                    </div>
                    <div>
                      <p className="font-bold text-stone-900">
                        {r.published_menu_count}
                      </p>
                      <p className="text-stone-500">Live</p>
                    </div>
                    <div>
                      <p className="inline-flex items-center gap-1 font-bold text-stone-900">
                        <BarChart2 className="h-3 w-3 text-brand-600" />
                        {r.scan_count}
                      </p>
                      <p className="text-stone-500">Scans</p>
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-stone-100 pt-4">
                  <Link
                    href={`/dashboard/restaurants/${r.id}`}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-stone-800"
                  >
                    {r.status === "approved"
                      ? "Manage Menus & QR"
                      : "View Status / Edit"}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  {r.status === "approved" && r.published_menu_count > 0 && (
                    <Link
                      href={`/m/${r.slug}`}
                      target="_blank"
                      className="inline-flex items-center justify-center rounded-xl border border-stone-200 p-2.5 text-stone-600 hover:bg-stone-100"
                      title="Open live public menu"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </Link>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </main>
    </div>
  );
}
