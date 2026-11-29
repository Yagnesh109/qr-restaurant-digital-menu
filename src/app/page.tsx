import Link from "next/link";
import {
  QrCode,
  Zap,
  Palette,
  FileSpreadsheet,
  ShieldCheck,
  Smartphone,
  Globe,
  BarChart3,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { SEEDED_TEMPLATES } from "@/db/seed";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <Navbar
        user={user ? { name: user.name, role: user.role } : null}
      />

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-stone-200 bg-gradient-to-b from-orange-50/70 via-white to-stone-50">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-24">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1 text-xs font-semibold text-brand-700">
              <Zap className="h-3.5 w-3.5" />
              Go from Sign-up to Printable QR in Under 15 Minutes
            </div>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-stone-900 sm:text-5xl lg:text-6xl">
              One Permanent QR.{" "}
              <span className="text-brand-600">Always-Current</span> Digital Menu.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-stone-600 sm:text-lg">
              Built for restaurants, cafes, bars, and hotels. Update prices, toggle sold-out
              dishes, switch templates, or import spreadsheets anytime—without ever
              reprinting your table QR codes.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href="/auth/register"
                className="inline-flex items-center gap-2 rounded-2xl bg-brand-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-brand-600/20 transition hover:bg-brand-700"
              >
                Start Free Restaurant Setup <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/m/spice-garden"
                className="inline-flex items-center gap-2 rounded-2xl border border-stone-300 bg-white px-5 py-3.5 text-sm font-bold text-stone-800 transition hover:bg-stone-100"
              >
                View Live Demo (/m/spice-garden)
                <ExternalLink className="h-4 w-4 text-stone-500" />
              </Link>
            </div>

            <div className="mt-8 grid grid-cols-3 gap-4 border-t border-stone-200/80 pt-6 text-xs sm:text-sm">
              <div>
                <p className="font-bold text-stone-900">&lt; 2s Load</p>
                <p className="text-stone-500">Fast on slow 3G/4G</p>
              </div>
              <div>
                <p className="font-bold text-stone-900">Zero App Install</p>
                <p className="text-stone-500">No diner login or tracking</p>
              </div>
              <div>
                <p className="font-bold text-stone-900">Print-Ready PDF</p>
                <p className="text-stone-500">A4, Table Tents, PNG, SVG</p>
              </div>
            </div>
          </div>

          {/* Interactive Phone Mockup Preview */}
          <div className="lg:col-span-5">
            <div className="mx-auto max-w-[320px] rounded-[2.5rem] border-[8px] border-stone-900 bg-white p-3 shadow-2xl">
              <div className="mx-auto mb-2.5 h-1.5 w-16 rounded-full bg-stone-200" />
              <div className="overflow-hidden rounded-[1.75rem] border border-stone-200 bg-[#fff7ed]">
                <div className="bg-gradient-to-r from-rose-900 to-amber-700 p-4 text-white">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-serif text-lg font-bold">Spice Garden</p>
                      <p className="text-[11px] opacity-85">All-Day Dining Menu</p>
                    </div>
                    <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold">
                      Table T1
                    </span>
                  </div>
                </div>
                <div className="space-y-2.5 p-3.5 text-stone-800">
                  <div className="flex gap-1.5 text-[10px] font-semibold">
                    <span className="rounded-full bg-rose-900 px-2.5 py-1 text-white">
                      Starters
                    </span>
                    <span className="rounded-full border border-stone-300 px-2.5 py-1">
                      Mains
                    </span>
                    <span className="rounded-full border border-stone-300 px-2.5 py-1">
                      Drinks
                    </span>
                  </div>
                  <div className="rounded-xl border border-amber-200/80 bg-white p-2.5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">Paneer Tikka</span>
                      <span className="text-xs font-extrabold text-rose-800">
                        ₹249.50
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-stone-500">
                      Char-grilled cottage cheese with Kashmiri chilli
                    </p>
                  </div>
                  <div className="rounded-xl border border-amber-200/80 bg-white p-2.5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">24-Hour Dal Makhani</span>
                      <span className="text-xs font-extrabold text-rose-800">
                        ₹310
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-stone-500">
                      Slow-simmered black lentils finished with cream
                    </p>
                  </div>
                  <Link
                    href="/m/spice-garden"
                    className="mt-2 block rounded-xl bg-stone-900 py-2 text-center text-xs font-bold text-white hover:bg-stone-800"
                  >
                    Open Live Interactive Menu →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Step Workflow */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="text-center">
          <h2 className="text-2xl font-extrabold sm:text-3xl">
            How MenuPulse Works
          </h2>
          <p className="mt-2 text-sm text-stone-600 sm:text-base">
            Verified multi-tenant onboarding keeps diners safe and owners in control.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {[
            {
              step: "01",
              title: "Register & Get Approved",
              desc: "Verify via OTP, submit your restaurant profile and logo. Admin approval unlocks your workspace cleanly.",
            },
            {
              step: "02",
              title: "Build & Customize",
              desc: "Start from 6 curated templates, type manually, or bulk-import up to 1,000 items via CSV/Excel with live phone preview.",
            },
            {
              step: "03",
              title: "Publish & Download QR",
              desc: "Publish your draft safely, download high-res PNG/SVG/PDF table tents, and track anonymous daily QR scans.",
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm"
            >
              <span className="inline-block rounded-xl bg-brand-100 px-3 py-1 text-xs font-extrabold text-brand-700">
                STEP {item.step}
              </span>
              <h3 className="mt-4 text-lg font-bold">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="border-y border-stone-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 className="text-2xl font-extrabold sm:text-3xl">
            Everything Built to PRD Standards
          </h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Smartphone,
                title: "Draft vs Published Safety",
                desc: "Edit prices, categories, or themes in Draft without altering what guests see until you click Publish.",
              },
              {
                icon: FileSpreadsheet,
                title: "CSV & Excel Bulk Import",
                desc: "Download our sample sheet, validate row-by-row errors, and import hundreds of items in seconds.",
              },
              {
                icon: Palette,
                title: "Live Theme & Block Customiser",
                desc: "Light/dark mode, colors with WCAG contrast warnings, curated fonts, and section ordering.",
              },
              {
                icon: QrCode,
                title: "Permanent & Per-Table QRs",
                desc: "Short codes (/q/k3F9aZ) and table labels (?table=T1) with 1024px PNG, SVG, ZIP, and print-ready PDFs.",
              },
              {
                icon: Globe,
                title: "Multi-Menu & Multi-Language",
                desc: "Run Lunch, Dinner, and Drinks menus with translations (EN, HI, AR/RTL) remembered locally on device.",
              },
              {
                icon: BarChart3,
                title: "Privacy-First Scan Analytics",
                desc: "Daily scans, device split (iOS/Android), peak hours, and CSV export—with zero personal data stored.",
              },
            ].map((f) => (
              <div
                key={f.title}
                className="rounded-2xl border border-stone-200/90 bg-stone-50/70 p-6"
              >
                <f.icon className="h-6 w-6 text-brand-600" />
                <h3 className="mt-3.5 text-base font-bold">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
                  {f.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Templates Showcase */}
      <section id="templates" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold sm:text-3xl">
              6 Ready-Made Menu Templates
            </h2>
            <p className="mt-1.5 text-sm text-stone-600">
              Switch templates anytime without losing a single menu item.
            </p>
          </div>
          <Link
            href="/auth/register"
            className="text-sm font-bold text-brand-600 hover:underline"
          >
            Try all templates free →
          </Link>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {SEEDED_TEMPLATES.map((tpl) => (
            <div
              key={tpl.id}
              className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm"
            >
              <div
                className="flex h-28 flex-col justify-between p-4"
                style={{
                  backgroundColor: tpl.settings.backgroundColor,
                  color: tpl.settings.textColor,
                }}
              >
                <span
                  className="w-fit rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                  style={{ backgroundColor: tpl.settings.primaryColor }}
                >
                  {tpl.category_tag}
                </span>
                <p className="text-lg font-bold">{tpl.name}</p>
              </div>
              <div className="p-4">
                <p className="text-sm text-stone-600">{tpl.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="border-t border-stone-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center">
            <h2 className="text-2xl font-extrabold sm:text-3xl">
              Simple, Transparent Plans
            </h2>
            <p className="mt-2 text-sm text-stone-600">
              Start free during Phase 1 onboarding. Upgrade only when you grow.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                name: "Starter Trial",
                price: "₹0",
                period: "Free in Phase 1",
                features: [
                  "1 Restaurant Outlet",
                  "1 Published Digital Menu",
                  "6 Ready-Made Templates",
                  "Print-Ready PNG, SVG & A4 PDF QR",
                ],
                cta: "Start Free",
                highlight: false,
              },
              {
                name: "Growth Cafe & Bistro",
                price: "₹499",
                period: "/ month (Phase 2)",
                features: [
                  "Multiple Menus (Lunch, Dinner, Bar)",
                  "Full Live Theme & Block Customiser",
                  "Per-Table QR Codes + Bulk ZIP/PDF",
                  "Multi-Language + Scan Analytics",
                ],
                cta: "Start Free Trial",
                highlight: true,
              },
              {
                name: "Hotel & Multi-Outlet",
                price: "₹1,499",
                period: "/ month (Phase 2)",
                features: [
                  "Unlimited Outlets Under 1 Owner",
                  "Staff Role Invites & Priority Review",
                  "CSV Analytics Export",
                  "Dedicated Support Runbook",
                ],
                cta: "Contact / Register",
                highlight: false,
              },
            ].map((plan) => (
              <div
                key={plan.name}
                className={`rounded-3xl border p-6 ${
                  plan.highlight
                    ? "border-brand-500 bg-orange-50/40 shadow-lg"
                    : "border-stone-200 bg-white"
                }`}
              >
                <h3 className="text-lg font-bold">{plan.name}</h3>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="text-3xl font-extrabold">{plan.price}</span>
                  <span className="text-xs text-stone-500">{plan.period}</span>
                </div>
                <ul className="mt-5 space-y-2.5 text-sm text-stone-700">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/auth/register"
                  className={`mt-6 block rounded-xl py-2.5 text-center text-sm font-bold ${
                    plan.highlight
                      ? "bg-brand-600 text-white hover:bg-brand-700"
                      : "bg-stone-900 text-white hover:bg-stone-800"
                  }`}
                >
                  {plan.cta}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-stone-200 bg-stone-900 py-10 text-stone-400">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs sm:flex-row sm:px-6">
          <div className="flex items-center gap-2 text-stone-200">
            <ShieldCheck className="h-4 w-4 text-brand-500" />
            <span className="font-semibold">MenuPulse QR Digital Menu Platform</span>
          </div>
          <div className="flex flex-wrap gap-5">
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
              Owner Help & Admin Runbook
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
