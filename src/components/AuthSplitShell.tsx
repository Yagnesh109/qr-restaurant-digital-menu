"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import {
  Activity,
  BarChart3,
  ChefHat,
  Palette,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  UtensilsCrossed,
} from "lucide-react";

interface AuthSplitShellProps {
  role: "owner" | "admin";
  activeTab?: "login" | "register";
  title: string;
  children: ReactNode;
}

export function AuthSplitShell({
  role,
  activeTab,
  title,
  children,
}: AuthSplitShellProps) {
  const isAdmin = role === "admin";

  const leftBg = isAdmin
    ? "bg-gradient-to-br from-stone-800 via-stone-900 to-stone-950"
    : "bg-gradient-to-br from-brand-600 via-brand-700 to-stone-900";

  return (
    <div className="grid min-h-screen bg-stone-50 md:grid-cols-12">
      {/* Left Full-Height Visual Panel */}
      <div
        className={`relative hidden flex-col justify-between overflow-hidden p-10 text-white md:col-span-7 md:flex ${leftBg}`}
      >
        {/* Subtle decorative background glows */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full bg-white/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-20 h-80 w-80 rounded-full bg-brand-400/20 blur-3xl"
        />

        <Link
          href="/"
          className="relative z-10 inline-flex items-center gap-2 text-base font-extrabold tracking-tight text-white hover:opacity-90"
        >
          <QrCode className="h-5 w-5" />
          <span>MenuPulse QR</span>
        </Link>

        {/* Center Visual Showcase + Icons */}
        <div className="relative z-10 my-auto max-w-lg py-6">
          <p className="text-xs font-bold uppercase tracking-widest text-white/75">
            {isAdmin ? "Platform Administration" : "Hotel & Restaurant Portal"}
          </p>
          <h2 className="mt-2 text-3xl font-extrabold leading-tight text-white">
            {isAdmin
              ? "Manage restaurants, subscriptions, and platform templates."
              : "Digital menus, table QR codes, and live kitchen orders."}
          </h2>

          {/* Illustrated Preview Card */}
          <div className="mt-7 rounded-3xl border border-white/15 bg-white/10 p-5 backdrop-blur-md">
            {isAdmin ? (
              <div className="flex items-center gap-5">
                <svg
                  viewBox="0 0 160 120"
                  className="h-28 w-36 shrink-0"
                  aria-hidden="true"
                >
                  <rect
                    x="8"
                    y="10"
                    width="144"
                    height="100"
                    rx="14"
                    fill="#1c1917"
                    stroke="#44403c"
                    strokeWidth="2"
                  />
                  <circle cx="30" cy="30" r="8" fill="#ea580c" />
                  <rect x="46" y="25" width="60" height="8" rx="4" fill="#e7e5e4" />
                  <rect x="22" y="54" width="18" height="40" rx="4" fill="#fb923c" />
                  <rect x="48" y="42" width="18" height="52" rx="4" fill="#ea580c" />
                  <rect x="74" y="60" width="18" height="34" rx="4" fill="#38bdf8" />
                  <rect x="100" y="36" width="18" height="58" rx="4" fill="#34d399" />
                  <rect x="126" y="48" width="14" height="46" rx="4" fill="#a8a29e" />
                </svg>

                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-white">
                    <ShieldCheck className="h-4 w-4 text-emerald-400" />
                    <span>Restaurant Approvals &amp; Audits</span>
                  </div>
                  <div className="flex items-center gap-2 font-semibold text-white/90">
                    <Activity className="h-4 w-4 text-sky-400" />
                    <span>Subscription Access Toggles</span>
                  </div>
                  <div className="flex items-center gap-2 font-semibold text-white/90">
                    <Palette className="h-4 w-4 text-amber-300" />
                    <span>Tap &amp; Drag Template Studio</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-5">
                <svg
                  viewBox="0 0 160 120"
                  className="h-28 w-36 shrink-0"
                  aria-hidden="true"
                >
                  <rect
                    x="8"
                    y="10"
                    width="96"
                    height="100"
                    rx="14"
                    fill="#fff7ed"
                  />
                  <path
                    d="M28 66 C28 42, 84 42, 84 66 Z"
                    fill="#ea580c"
                  />
                  <circle cx="56" cy="42" r="5" fill="#7c2d12" />
                  <rect x="22" y="68" width="68" height="6" rx="3" fill="#9a3412" />
                  <rect x="24" y="84" width="64" height="6" rx="3" fill="#fdba74" />
                  <rect x="34" y="94" width="44" height="5" rx="2.5" fill="#fed7aa" />
                  {/* QR card */}
                  <rect
                    x="112"
                    y="28"
                    width="42"
                    height="56"
                    rx="10"
                    fill="#ffffff"
                  />
                  <rect x="120" y="38" width="10" height="10" rx="2" fill="#1c1917" />
                  <rect x="136" y="38" width="10" height="10" rx="2" fill="#ea580c" />
                  <rect x="120" y="54" width="10" height="10" rx="2" fill="#ea580c" />
                  <rect x="136" y="54" width="10" height="10" rx="2" fill="#1c1917" />
                </svg>

                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-white">
                    <UtensilsCrossed className="h-4 w-4 text-amber-200" />
                    <span>Instant Digital Menus</span>
                  </div>
                  <div className="flex items-center gap-2 font-semibold text-white/90">
                    <Smartphone className="h-4 w-4 text-amber-200" />
                    <span>Table QR Scan &amp; Ordering</span>
                  </div>
                  <div className="flex items-center gap-2 font-semibold text-white/90">
                    <ChefHat className="h-4 w-4 text-amber-200" />
                    <span>Live Kitchen Order Tracking</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Icon Badges */}
          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            {isAdmin ? (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white/90">
                  <Store className="h-3.5 w-3.5" /> Multi-Restaurant
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white/90">
                  <BarChart3 className="h-3.5 w-3.5" /> Live Analytics
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white/90">
                  <ShieldCheck className="h-3.5 w-3.5" /> Role-Protected
                </span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white/90">
                  <QrCode className="h-3.5 w-3.5" /> Custom QR Codes
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white/90">
                  <Sparkles className="h-3.5 w-3.5" /> Curated Themes
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white/90">
                  <ChefHat className="h-3.5 w-3.5" /> Real-Time Kitchen
                </span>
              </>
            )}
          </div>
        </div>

        <p className="relative z-10 text-xs text-white/60">
          © {new Date().getFullYear()} MenuPulse QR
        </p>
      </div>

      {/* Right Full-Height Form Panel */}
      <div className="flex flex-col justify-between bg-stone-50 px-6 py-10 text-stone-900 sm:px-12 md:col-span-5">
        {/* Top Mobile Brand */}
        <div className="flex items-center justify-between md:hidden">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-extrabold text-stone-900"
          >
            <QrCode className="h-4 w-4 text-brand-600" />
            <span>MenuPulse QR</span>
          </Link>
        </div>

        {/* Bordered Form Card */}
        <div className="mx-auto my-auto w-full max-w-sm rounded-3xl border border-stone-200 bg-white p-7 shadow-sm">
          {!isAdmin && activeTab ? (
            <div className="mb-7 flex items-center gap-6 border-b border-stone-100 pb-3 text-lg font-bold">
              <Link
                href="/auth/login"
                className={
                  activeTab === "login"
                    ? "text-stone-900"
                    : "text-stone-400 hover:text-stone-700"
                }
              >
                Sign In
              </Link>
              <Link
                href="/auth/register"
                className={
                  activeTab === "register"
                    ? "text-stone-900"
                    : "text-stone-400 hover:text-stone-700"
                }
              >
                Sign Up
              </Link>
            </div>
          ) : (
            <h1 className="mb-7 border-b border-stone-100 pb-3 text-xl font-extrabold text-stone-900">
              {title}
            </h1>
          )}

          {children}
        </div>

        {/* Simple Footer */}
        <div className="flex items-center justify-center gap-4 text-xs text-stone-400">
          <Link href="/" className="hover:text-stone-700">
            Home
          </Link>
          <span>·</span>
          <Link href="/help" className="hover:text-stone-700">
            Help
          </Link>
          <span>·</span>
          <Link
            href={isAdmin ? "/auth/login" : "/admin/login"}
            className="hover:text-stone-700"
          >
            {isAdmin ? "Owner Portal" : "Admin Portal"}
          </Link>
        </div>
      </div>
    </div>
  );
}
