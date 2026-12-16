"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Plus,
  Store,
  ExternalLink,
  AlertTriangle,
} from "lucide-react";
import { DashboardHeader } from "@/components/DashboardHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { ordersUrl, restaurantUrl } from "@/lib/url-mask";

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
  subscription_active?: number | boolean;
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

  useEffect(() => {
    const load = async () => {
      const [meRes, rRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/restaurants"),
      ]);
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

      if (rRes.ok) {
        const rData = await rRes.json();
        setRestaurants(rData.restaurants || []);
      }
      setLoading(false);
    };
    load();
  }, [router]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-50 text-sm text-stone-500">
        Loading your workspace...
      </div>
    );
  }

  const totalRestaurants = restaurants.length;
  const totalLiveMenus = restaurants.reduce(
    (sum, r) => sum + (r.published_menu_count || 0),
    0
  );
  const totalScans = restaurants.reduce(
    (sum, r) => sum + (r.scan_count || 0),
    0
  );
  const awaitingReview = restaurants.filter(
    (r) => r.status === "pending" || r.status === "changes_required"
  ).length;

  return (
    <div className="min-h-screen bg-stone-50">
      <DashboardHeader title="MenuPulse Owner" userEmail={user?.email} />

      <main className="w-full px-4 py-8 sm:px-6 lg:px-8">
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

        <div>
          <h1 className="text-2xl font-extrabold text-stone-900">
            Welcome back, {user?.name}
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Manage your restaurants, digital menus, themes, and QR codes.
          </p>
        </div>

        {/* Summary KPI Cards */}
        <div className="mt-7 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-stone-500">Restaurants</p>
            <p className="mt-2 text-2xl font-extrabold text-stone-900">
              {totalRestaurants}
            </p>
          </div>
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-stone-500">Live menus</p>
            <p className="mt-2 text-2xl font-extrabold text-stone-900">
              {totalLiveMenus}
            </p>
          </div>
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-stone-500">Total QR scans</p>
            <p className="mt-2 text-2xl font-extrabold text-brand-600">
              {totalScans}
            </p>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 shadow-sm">
            <p className="text-xs font-semibold text-amber-800">Awaiting review</p>
            <p className="mt-2 text-2xl font-extrabold text-amber-800">
              {awaitingReview}
            </p>
          </div>
        </div>

        {/* Restaurants Grid */}
        <h2 className="mt-8 text-lg font-extrabold text-stone-900">
          Your restaurants
        </h2>
        <div className="mt-4 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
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
            <>
              {restaurants.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-col justify-between rounded-3xl border border-stone-200 bg-white p-6 shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-lg font-extrabold text-stone-900">
                        {r.name}
                      </h3>
                      <StatusBadge status={r.status} />
                    </div>
                    <p className="mt-1 text-xs text-stone-500">{r.address}</p>

                    <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-stone-100 px-3 py-2 font-mono text-xs text-stone-600">
                      <span className="truncate">/m/{r.slug}</span>
                      <span className="shrink-0">Code: {r.short_code}</span>
                    </div>

                    {r.status === "pending" && (
                      <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-800">
                        Your listing is under review. Menus and QR codes unlock once it is
                        approved.
                      </div>
                    )}

                    {r.status === "changes_required" && r.review_notes && (
                      <div className="mt-3 rounded-xl border border-orange-200 bg-orange-50 p-3 text-xs text-orange-900">
                        <strong>Admin Note:</strong> {r.review_notes}
                      </div>
                    )}

                    {(r.subscription_active === 0 ||
                      r.subscription_active === false) && (
                      <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                        Subscription disabled by administrator. System access and
                        public QR menus are paused.
                      </div>
                    )}

                    <div className="mt-4 grid grid-cols-3 gap-2 border-t border-stone-100 pt-4 text-center">
                      <div>
                        <p className="text-lg font-extrabold text-stone-900">
                          {r.menu_count}
                        </p>
                        <p className="text-xs text-stone-500">Menus</p>
                      </div>
                      <div>
                        <p className="text-lg font-extrabold text-stone-900">
                          {r.published_menu_count}
                        </p>
                        <p className="text-xs text-stone-500">Live</p>
                      </div>
                      <div>
                        <p
                          className={`text-lg font-extrabold ${
                            r.scan_count > 0 ? "text-brand-600" : "text-stone-900"
                          }`}
                        >
                          {r.scan_count}
                        </p>
                        <p className="text-xs text-stone-500">Scans</p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2">
                    {r.subscription_active === 0 ||
                    r.subscription_active === false ? (
                      <span className="inline-flex flex-1 items-center justify-center rounded-xl bg-stone-200 px-3.5 py-2.5 text-xs font-bold text-stone-500">
                        Subscription Disabled
                      </span>
                    ) : (
                      <>
                        <Link
                          href={restaurantUrl(r.id)}
                          className="inline-flex flex-1 items-center justify-center rounded-xl bg-stone-900 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-stone-800"
                        >
                          {r.status === "approved"
                            ? "Manage Menus & QR"
                            : "View Status / Edit"}
                        </Link>
                        <Link
                          href={ordersUrl(r.id)}
                          className="inline-flex items-center justify-center rounded-xl border border-stone-200 px-3 py-2.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                          title="View kitchen orders for this restaurant"
                        >
                          Kitchen Orders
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
                      </>
                    )}
                  </div>
                </div>
              ))}

              <Link
                href="/dashboard/onboarding"
                className="flex min-h-[260px] flex-col items-center justify-center rounded-3xl border-2 border-dashed border-stone-300 bg-transparent p-6 text-center transition hover:border-brand-400 hover:bg-white/70"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-100 text-brand-600">
                  <Plus className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-bold text-stone-900">
                  Add another restaurant
                </p>
                <p className="mt-1 text-xs text-stone-500">
                  Create menus and QR codes for a new location.
                </p>
              </Link>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
