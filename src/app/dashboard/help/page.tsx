"use client";

import Link from "next/link";
import { HelpCircle, QrCode, BookOpen, Shield, ExternalLink } from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { PageHeader } from "@/components/owner/ui";

export default function OwnerHelpPage() {
  return (
    <OwnerShell
      breadcrumb={[{ label: "Account" }, { label: "Help & Support" }]}
    >
      <PageHeader
        title="Help & Support"
        subtitle="Quick guides, QR printing standards, and platform workflow tips."
        actions={
          <Link
            href="/help"
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
          >
            Public Help Guide <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        }
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-stone-900">
            <BookOpen className="h-4 w-4 text-brand-600" /> Onboarding & Menus
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-xs leading-relaxed text-stone-600">
            <li>Verify your account OTP before submitting a new restaurant profile.</li>
            <li>New restaurants start in <strong>Pending</strong> until reviewed by an admin.</li>
            <li>If marked <strong>Changes Required</strong>, review admin notes in Restaurant Profile and resubmit.</li>
            <li>Once approved, create menus manually, from a starter sample, or via CSV/Excel import.</li>
          </ul>
        </section>

        <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-stone-900">
            <QrCode className="h-4 w-4 text-emerald-600" /> QR Printing Checklist
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-xs leading-relaxed text-stone-600">
            <li>Always keep a quiet white margin around every QR code.</li>
            <li>Print at least <strong>2.5 × 2.5 cm</strong> (5 × 5 cm recommended for table tents).</li>
            <li>Test-scan one sample with both iOS and Android cameras before bulk printing.</li>
            <li>QR URLs stay permanent even when you update menu items, prices, or themes.</li>
          </ul>
        </section>

        <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm lg:col-span-2">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-stone-900">
            <Shield className="h-4 w-4 text-sky-600" /> Multi-Restaurant Isolation & Support
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-stone-600">
            Use the restaurant context selector in the top header to switch between
            locations you own. Every menu, QR code, table, order, and analytics
            report is strictly verified server-side against your authenticated
            account.
          </p>
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-stone-100 bg-stone-50 px-4 py-3 text-xs text-stone-600">
            <HelpCircle className="h-4 w-4 shrink-0 text-stone-400" />
            <span>
              In-app support ticketing is not configured in this deployment. Reach
              out to your MenuPulse platform administrator for subscription or
              approval assistance.
            </span>
          </div>
        </section>
      </div>
    </OwnerShell>
  );
}
