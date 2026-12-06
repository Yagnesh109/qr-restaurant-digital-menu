import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  CloudUpload,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  Globe,
  Lock,
  Palette,
  QrCode,
  ScanLine,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  UtensilsCrossed,
  Zap,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { SEEDED_TEMPLATES } from "@/db/seed";
import { getCurrentUser } from "@/lib/auth";

function isQrCellFilled(r: number, c: number): boolean {
  // Top-left finder (0..2, 0..2) + separator (row 3 or col 3)
  if (r <= 3 && c <= 3) {
    if (r === 3 || c === 3) return false;
    return r === 0 || r === 2 || c === 0 || c === 2 || (r === 1 && c === 1);
  }
  // Top-right finder (0..2, 10..12) + separator (row 3 or col 9)
  if (r <= 3 && c >= 9) {
    if (r === 3 || c === 9) return false;
    return r === 0 || r === 2 || c === 10 || c === 12 || (r === 1 && c === 11);
  }
  // Bottom-left finder (10..12, 0..2) + separator (row 9 or col 3)
  if (r >= 9 && c <= 3) {
    if (r === 9 || c === 3) return false;
    return r === 10 || r === 12 || c === 0 || c === 2 || (r === 11 && c === 1);
  }
  return (r * 7 + c * 11 + ((r * c) % 5)) % 5 < 2;
}

function FakeQrCard({ className = "" }: { className?: string }) {
  const cells: boolean[] = [];
  for (let r = 0; r < 13; r += 1) {
    for (let c = 0; c < 13; c += 1) {
      cells.push(isQrCellFilled(r, c));
    }
  }

  return (
    <div
      className={`w-40 rounded-2xl border border-stone-200 bg-white p-3.5 text-stone-900 shadow-2xl shadow-stone-950/40 ${className}`}
    >
      <div className="grid grid-cols-13 gap-[2px] rounded-lg bg-white p-1" style={{ gridTemplateColumns: "repeat(13, minmax(0, 1fr))" }}>
        {cells.map((filled, idx) => (
          <span
            key={idx}
            className={`aspect-square rounded-[1px] ${
              filled ? "bg-stone-900" : "bg-stone-100"
            }`}
          />
        ))}
      </div>
      <p className="mt-2.5 text-center text-[10px] font-extrabold tracking-[0.14em] text-stone-900">
        SCAN FOR LIVE MENU
      </p>
      <p className="mt-0.5 text-center text-[8px] text-stone-400">
        No app needed · Always current
      </p>
    </div>
  );
}

function HeroPhoneMockup() {
  return (
    <div className="w-[230px] shrink-0 rounded-[2.5rem] border-[8px] border-stone-900 bg-white p-2.5 text-stone-900 shadow-2xl">
      <div className="mx-auto mb-2 h-1.5 w-14 rounded-full bg-stone-200" />
      <div className="overflow-hidden rounded-[1.75rem] bg-[#fff7ed]">
        <div className="bg-gradient-to-r from-rose-900 to-amber-700 px-3 py-3 text-white">
          <div className="flex items-start justify-between gap-1.5">
            <div>
              <p className="font-serif text-sm font-bold leading-tight">
                Spice Garden
              </p>
              <p className="mt-0.5 text-[10px] text-white/80">
                All-Day Dining Menu
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-white/20 px-2 py-0.5 text-[9px] font-semibold text-white">
              Table T1
            </span>
          </div>
        </div>

        <div className="space-y-2 p-2.5">
          <div className="flex gap-1.5 text-[10px] font-semibold">
            <span className="rounded-full bg-rose-900 px-2.5 py-0.5 text-white">
              Starters
            </span>
            <span className="rounded-full border border-amber-200 bg-white px-2.5 py-0.5 text-stone-700">
              Mains
            </span>
            <span className="rounded-full border border-amber-200 bg-white px-2.5 py-0.5 text-stone-700">
              Drinks
            </span>
          </div>

          <div className="rounded-lg border border-amber-200/80 bg-white p-2 shadow-sm">
            <div className="flex items-center justify-between gap-1">
              <p className="text-[11px] font-bold text-stone-900">
                Paneer Tikka
              </p>
              <span className="text-[10px] font-bold text-rose-900">
                ₹249.50
              </span>
            </div>
            <p className="mt-0.5 text-[9px] leading-snug text-stone-500">
              Char-grilled cottage cheese, Kashmiri chilli
            </p>
          </div>

          <div className="rounded-lg border border-amber-200/80 bg-white p-2 shadow-sm">
            <div className="flex items-center justify-between gap-1">
              <p className="text-[11px] font-bold text-stone-900">
                24-Hour Dal Makhani
              </p>
              <span className="text-[10px] font-bold text-rose-900">₹310</span>
            </div>
            <p className="mt-0.5 text-[9px] leading-snug text-stone-500">
              Slow-simmered black lentils, white butter
            </p>
          </div>

          <div className="rounded-lg border border-amber-200/80 bg-white p-2 opacity-60 shadow-sm">
            <div className="flex items-center justify-between gap-1">
              <p className="text-[11px] font-bold text-stone-700 line-through">
                Subz Dum Biryani
              </p>
              <span className="rounded-full bg-stone-200 px-1.5 py-0.5 text-[8px] font-bold text-stone-700">
                Sold out
              </span>
            </div>
          </div>

          <Link
            href="/m/spice-garden"
            className="mt-1 block w-full rounded-xl bg-stone-900 py-2 text-center text-[10px] font-bold text-white transition hover:bg-stone-800"
          >
            Open Live Interactive Menu →
          </Link>
        </div>
      </div>
    </div>
  );
}

export default async function HomePage() {
  let user: Awaited<ReturnType<typeof getCurrentUser>> = null;
  try {
    user = await getCurrentUser();
  } catch {
    user = null;
  }

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <Navbar user={user ? { name: user.name, role: user.role } : null} />

      {/* 1. Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-600 via-brand-700 to-stone-900 text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.07)_1px,transparent_0)] [background-size:22px_22px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-brand-400/30 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-10 h-80 w-80 rounded-full bg-amber-400/20 blur-3xl"
        />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-3.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
              <Zap className="h-3.5 w-3.5 text-brand-200" />
              Go from sign-up to printable QR in under 15 minutes
            </div>

            <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              One Permanent QR.{" "}
              <span className="text-brand-200">Always-Current</span> Digital
              Menu.
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/85 sm:text-lg">
              MenuPulse turns any restaurant&apos;s paper menu into a live web
              page. You build and update the menu from your dashboard — guests
              simply scan the printed QR at the table and see it in their phone
              browser. No app to install, nothing to reprint, ever.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href="/auth/register"
                className="inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-3.5 text-sm font-bold text-brand-700 shadow-lg shadow-stone-950/20 transition hover:bg-brand-50"
              >
                Start Free Restaurant Setup <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/m/spice-garden"
                target="_blank"
                className="inline-flex items-center gap-2 rounded-2xl border border-white/30 bg-white/10 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-white/20"
              >
                View Live Demo Menu <ExternalLink className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-8 grid grid-cols-3 gap-4 border-t border-white/15 pt-6 text-xs sm:text-sm">
              <div>
                <p className="font-bold text-white">&lt; 2s Load</p>
                <p className="text-white/60">Fast on slow 3G/4G</p>
              </div>
              <div>
                <p className="font-bold text-white">Zero App Install</p>
                <p className="text-white/60">No diner login or tracking</p>
              </div>
              <div>
                <p className="font-bold text-white">Print-Ready PDF</p>
                <p className="text-white/60">A4, table tents, PNG, SVG</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center gap-4 sm:flex-row lg:col-span-5 lg:justify-end">
            <FakeQrCard className="-rotate-3" />

            <div className="flex flex-col items-center gap-1.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-white/10 text-white backdrop-blur-sm">
                <ScanLine className="h-4 w-4" />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/70">
                Guest scans
              </span>
            </div>

            <HeroPhoneMockup />
          </div>
        </div>
      </section>

      {/* 2. How the system works */}
      <section
        id="how-it-works"
        className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
      >
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-brand-700">
            <Sparkles className="h-3.5 w-3.5" />
            HOW THE SYSTEM WORKS
          </span>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-stone-900 sm:text-4xl">
            From your dashboard to the guest&apos;s phone
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-stone-600 sm:text-base">
            The QR code stores only a short link — never the menu itself. Every
            scan fetches the live published menu from the platform, so edits
            reach the table instantly.
          </p>
        </div>

        <div className="mt-12 flex flex-col items-stretch gap-5 lg:flex-row lg:items-center lg:gap-4">
          <div className="relative flex-1 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
            <span className="absolute -top-3 left-6 rounded-full bg-brand-600 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
              You
            </span>
            <div className="mt-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-md shadow-brand-600/30">
              <Store className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-stone-900">
              Owner dashboard
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
              Edit prices, mark items sold out, switch themes — from any
              browser.
            </p>
          </div>

          <div className="flex flex-col items-center justify-center gap-1 self-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-dashed border-stone-300 bg-white text-brand-600">
              <ArrowRight className="h-4 w-4 rotate-90 lg:rotate-0" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
              Publish
            </span>
          </div>

          <div className="relative flex-1 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
            <span className="absolute -top-3 left-6 rounded-full bg-brand-600 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
              Publish
            </span>
            <div className="mt-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-md shadow-brand-600/30">
              <CloudUpload className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-stone-900">
              One click to live
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
              Your changes go live on your public link the moment you publish.
            </p>
          </div>

          <div className="flex flex-col items-center justify-center gap-1 self-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-dashed border-stone-300 bg-white text-brand-600">
              <ArrowRight className="h-4 w-4 rotate-90 lg:rotate-0" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
              Scan QR
            </span>
          </div>

          <div className="relative flex-1 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
            <span className="absolute -top-3 left-6 rounded-full bg-brand-600 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
              Guest
            </span>
            <div className="mt-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-md shadow-brand-600/30">
              <Smartphone className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-stone-900">
              Guest&apos;s phone
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
              The same printed QR always serves the newest published menu.
            </p>
          </div>
        </div>
      </section>

      {/* 3. Two journeys */}
      <section className="border-y border-stone-200 bg-white py-16">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          {/* Left: Owners */}
          <div className="flex flex-col justify-between rounded-3xl border border-stone-200 bg-stone-50/70 p-7 sm:p-8">
            <div>
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-md shadow-brand-600/30">
                  <Store className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold text-stone-900">
                    For restaurant owners
                  </h2>
                  <p className="text-sm text-stone-500">
                    Set up once, update forever
                  </p>
                </div>
              </div>

              <div className="mt-8 space-y-6">
                {[
                  {
                    step: 1,
                    title: "Register & get verified",
                    desc: "Sign up with email or phone, verify via OTP, and submit your restaurant profile. Our team approves it before it goes public.",
                    icon: ShieldCheck,
                  },
                  {
                    step: 2,
                    title: "Build your menu",
                    desc: "Start from a ready template, type items manually, or import a CSV/Excel sheet in bulk. Categories, prices, photos, veg tags — all in one builder.",
                    icon: UtensilsCrossed,
                  },
                  {
                    step: 3,
                    title: "Brand it & publish",
                    desc: "Pick colours, fonts and layout with a live phone preview. Draft safely — guests see nothing until you hit Publish.",
                    icon: Palette,
                  },
                  {
                    step: 4,
                    title: "Print your QR",
                    desc: "Download a high-res PNG, SVG, or print-ready table-tent PDF. Print once — the same code works forever.",
                    icon: QrCode,
                  },
                ].map((item, idx, arr) => (
                  <div key={item.step} className="relative flex gap-4">
                    <div className="flex flex-col items-center">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-extrabold text-brand-700">
                        {item.step}
                      </span>
                      {idx < arr.length - 1 && (
                        <span className="mt-1.5 w-px flex-1 border-l border-dashed border-stone-300" />
                      )}
                    </div>
                    <div className="pb-2">
                      <h3 className="inline-flex items-center gap-2 text-base font-bold text-stone-900">
                        <item.icon className="h-4 w-4 text-brand-600" />
                        {item.title}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-stone-600">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <Link
              href="/auth/register"
              className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-brand-700"
            >
              Create your restaurant <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Right: Guests */}
          <div className="flex flex-col justify-between rounded-3xl bg-stone-900 p-7 text-white sm:p-8">
            <div>
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-md shadow-brand-600/30">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold text-white">
                    For your guests
                  </h2>
                  <p className="text-sm text-stone-400">
                    Scan, browse, decide — nothing else
                  </p>
                </div>
              </div>

              <div className="mt-8 space-y-6">
                {[
                  {
                    step: 1,
                    title: "Scan the code",
                    desc: "Point the phone camera at the table QR. Nothing to install, no account needed.",
                    icon: ScanLine,
                  },
                  {
                    step: 2,
                    title: "Menu opens instantly",
                    desc: "The restaurant's live menu loads in the browser in under 2 seconds — always the latest published version.",
                    icon: Zap,
                  },
                  {
                    step: 3,
                    title: "Browse & decide",
                    desc: "Search, filter veg or non-veg, switch language, and read item details. Zero sign-up, zero personal data collected.",
                    icon: UtensilsCrossed,
                  },
                ].map((item, idx, arr) => (
                  <div key={item.step} className="relative flex gap-4">
                    <div className="flex flex-col items-center">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-extrabold text-brand-200">
                        {item.step}
                      </span>
                      {idx < arr.length - 1 && (
                        <span className="mt-1.5 w-px flex-1 border-l border-dashed border-white/20" />
                      )}
                    </div>
                    <div className="pb-2">
                      <h3 className="inline-flex items-center gap-2 text-base font-bold text-white">
                        <item.icon className="h-4 w-4 text-brand-300" />
                        {item.title}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-stone-300">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <Link
              href="/m/spice-garden"
              target="_blank"
              className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-white/30 bg-white/10 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-white/20"
            >
              Try the guest experience yourself{" "}
              <ExternalLink className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 4. Core mechanism band */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 via-brand-700 to-stone-900 p-8 text-white shadow-xl shadow-brand-900/20 sm:p-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full bg-amber-400/20 blur-3xl"
          />

          <div className="relative flex flex-col items-center justify-between gap-8 sm:flex-row">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                The QR never changes.{" "}
                <span className="text-brand-200">The menu always does.</span>
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-white/85 sm:text-base">
                Because the printed code only holds a short link (like{" "}
                <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-xs text-white">
                  /m/spice-garden
                </span>
                ), you can change prices, add dishes or redesign the whole menu
                after printing. Guests always get the newest version — no
                reprints, no stale menus, no extra cost.
              </p>

              <div className="mt-6 flex flex-wrap gap-5 text-sm font-semibold">
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-brand-200" />1
                  permanent link
                </span>
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-brand-200" />0
                  reprints needed
                </span>
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-brand-200" />
                  Unlimited live updates
                </span>
              </div>
            </div>

            <FakeQrCard className="hidden shrink-0 rotate-2 sm:block" />
          </div>
        </div>
      </section>

      {/* 5. Features grid */}
      <section
        id="features"
        className="border-y border-stone-200 bg-white py-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-extrabold tracking-tight text-stone-900">
                Everything a small restaurant needs
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-stone-600 sm:text-base">
                Built as one multi-tenant platform — your dashboard, public
                menu, QR tooling and analytics in a single place.
              </p>
            </div>
            <Link
              href="/help"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-600 hover:text-brand-700"
            >
              Read the owner guide <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Smartphone,
                title: "Draft vs published safety",
                desc: "Edit prices, categories, or themes in Draft without altering what guests see until you click Publish.",
              },
              {
                icon: FileSpreadsheet,
                title: "CSV & Excel bulk import",
                desc: "Download the sample sheet, get row-by-row validation, and import up to 1,000 items in seconds.",
              },
              {
                icon: Palette,
                title: "Live theme customiser",
                desc: "Light/dark mode, brand colours with WCAG contrast warnings, curated fonts, and reorderable sections.",
              },
              {
                icon: QrCode,
                title: "Permanent & per-table QRs",
                desc: "Short codes (/q/k3F9aZ) and table labels (?table=T1) with 1024px PNG, SVG, bulk ZIP and print-ready PDFs.",
              },
              {
                icon: Globe,
                title: "Multi-menu & multi-language",
                desc: "Run Lunch, Dinner and Drinks menus with translations (EN, HI, AR/RTL) remembered on the guest's device.",
              },
              {
                icon: BarChart3,
                title: "Privacy-first scan analytics",
                desc: "Daily scans, device split, per-table breakdown and CSV export — with zero personal data stored.",
              },
            ].map((feat) => (
              <div
                key={feat.title}
                className="rounded-2xl border border-stone-200/90 bg-stone-50/70 p-6 transition hover:-translate-y-0.5 hover:border-brand-200 hover:bg-brand-50/40 hover:shadow-md"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-stone-200 bg-white text-brand-600 shadow-sm">
                  <feat.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-stone-900">
                  {feat.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
                  {feat.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Templates showcase */}
      <section
        id="templates"
        className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight text-stone-900">
              6 ready-made menu designs
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-stone-600 sm:text-base">
              Every template is the same live renderer with different theme
              settings — switch anytime without losing a single item.
            </p>
          </div>
          <Link
            href="/auth/register"
            className="text-sm font-bold text-brand-600 hover:text-brand-700"
          >
            Try all templates free →
          </Link>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {SEEDED_TEMPLATES.map((tpl) => (
            <div
              key={tpl.id}
              className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm"
            >
              <div
                className="px-5 py-5"
                style={{
                  backgroundColor: tpl.settings.backgroundColor,
                  color: tpl.settings.textColor,
                }}
              >
                <span
                  className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                  style={{ backgroundColor: tpl.settings.primaryColor }}
                >
                  {tpl.category_tag}
                </span>
                <h3 className="mt-2.5 text-lg font-bold">{tpl.name}</h3>
              </div>

              <div className="p-5">
                <p className="text-sm leading-relaxed text-stone-600">
                  {tpl.description}
                </p>
                <div className="mt-4 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-4 w-4 rounded-full border border-stone-200"
                      style={{ backgroundColor: tpl.settings.primaryColor }}
                      title="Primary colour"
                    />
                    <span
                      className="h-4 w-4 rounded-full border border-stone-200"
                      style={{ backgroundColor: tpl.settings.secondaryColor }}
                      title="Secondary colour"
                    />
                    <span
                      className="h-4 w-4 rounded-full border border-stone-200"
                      style={{ backgroundColor: tpl.settings.backgroundColor }}
                      title="Background colour"
                    />
                  </div>
                  <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-stone-600">
                    {tpl.settings.mode}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 7. Trust strip */}
      <section className="border-y border-stone-200 bg-white py-10">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          {[
            { icon: ShieldCheck, label: "Admin-verified restaurants" },
            { icon: Lock, label: "Strict per-owner data isolation" },
            { icon: Eye, label: "No guest tracking — anonymous scans only" },
            { icon: Clock, label: "Loads in under 2 seconds on 3G" },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <item.icon className="h-5 w-5" />
              </div>
              <p className="text-sm font-semibold text-stone-800">
                {item.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 8. Pricing */}
      <section
        id="pricing"
        className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
      >
        <div className="text-center">
          <h2 className="text-3xl font-extrabold tracking-tight text-stone-900">
            Simple, transparent plans
          </h2>
          <p className="mt-2 text-sm text-stone-600 sm:text-base">
            Start free during Phase 1 onboarding. Upgrade only when you grow.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {[
            {
              name: "Starter Trial",
              price: "₹0",
              period: "Free in Phase 1",
              highlighted: false,
              cta: "Start Free",
              features: [
                "1 restaurant outlet",
                "1 published digital menu",
                "6 ready-made templates",
                "Print-ready PNG, SVG & A4 PDF QR",
              ],
            },
            {
              name: "Growth Cafe & Bistro",
              price: "₹499",
              period: "/ month (Phase 2)",
              highlighted: true,
              cta: "Start Free Trial",
              features: [
                "Multiple menus (Lunch, Dinner, Bar)",
                "Full live theme & block customiser",
                "Per-table QR codes + bulk ZIP/PDF",
                "Multi-language + scan analytics",
              ],
            },
            {
              name: "Hotel & Multi-Outlet",
              price: "₹1,499",
              period: "/ month (Phase 2)",
              highlighted: false,
              cta: "Contact / Register",
              features: [
                "Unlimited outlets under 1 owner",
                "Staff role invites & priority review",
                "CSV analytics export",
                "Dedicated support runbook",
              ],
            },
          ].map((plan) => (
            <div
              key={plan.name}
              className={`flex flex-col justify-between rounded-3xl border p-6 ${
                plan.highlighted
                  ? "border-brand-500 bg-orange-50/40 shadow-lg"
                  : "border-stone-200 bg-white shadow-sm"
              }`}
            >
              <div>
                <h3 className="text-lg font-bold text-stone-900">
                  {plan.name}
                </h3>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="text-3xl font-extrabold text-stone-900">
                    {plan.price}
                  </span>
                  <span className="text-xs font-medium text-stone-500">
                    {plan.period}
                  </span>
                </div>

                <ul className="mt-6 space-y-3">
                  {plan.features.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2.5 text-sm text-stone-700"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href="/auth/register"
                className={`mt-8 block w-full rounded-2xl py-3 text-center text-sm font-bold text-white transition ${
                  plan.highlighted
                    ? "bg-brand-600 hover:bg-brand-700"
                    : "bg-stone-900 hover:bg-stone-800"
                }`}
              >
                {plan.cta}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* 9. Final CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-stone-200 bg-white p-8 text-center shadow-sm sm:p-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-brand-100 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -right-16 h-56 w-56 rounded-full bg-amber-100 blur-3xl"
          />

          <div className="relative mx-auto max-w-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-md shadow-brand-600/30">
              <QrCode className="h-7 w-7" />
            </div>

            <h2 className="mt-5 text-3xl font-extrabold tracking-tight text-stone-900 sm:text-4xl">
              Ready to retire your paper menus?
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-stone-600 sm:text-base">
              Create your profile, import your menu, and download a printable QR
              today — free while the platform is in Phase 1. No credit card, no
              app for your guests.
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
              <Link
                href="/auth/register"
                className="inline-flex items-center gap-2 rounded-2xl bg-brand-600 px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-brand-700"
              >
                Start Free Restaurant Setup <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/m/spice-garden"
                target="_blank"
                className="inline-flex items-center gap-2 rounded-2xl border border-stone-300 bg-white px-5 py-3.5 text-sm font-bold text-stone-800 transition hover:bg-stone-50"
              >
                See a Live Menu First <ExternalLink className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 10. Footer */}
      <footer className="bg-stone-900 py-10 text-stone-400">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 text-stone-200">
            <ShieldCheck className="h-4 w-4 text-brand-500" />
            <span className="font-semibold">
              MenuPulse QR Digital Menu Platform
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <Link href="/m/spice-garden" className="hover:text-white">
              Demo Public Menu
            </Link>
            <Link href="/auth/login" className="hover:text-white">
              Owner Login
            </Link>
            <Link href="/admin/login" className="hover:text-white">
              Admin Console
            </Link>
            <Link href="/help" className="hover:text-white">
              Owner Help &amp; Admin Runbook
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
