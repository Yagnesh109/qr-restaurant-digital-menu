import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HelpPage() {
  const user = await getCurrentUser();
  return (
    <div className="min-h-screen bg-stone-50">
      <Navbar user={user ? { name: user.name, role: user.role } : null} />
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-extrabold">Owner Help Guide & Admin Runbook</h1>
        <p className="mt-2 text-sm text-stone-600">
          Quick reference for restaurant owners, platform reviewers, and print best practices.
        </p>

        <div className="mt-8 space-y-6">
          <section className="rounded-2xl border border-stone-200 bg-white p-6">
            <h2 className="text-lg font-bold">1. Restaurant Onboarding & Approval Rules</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-stone-700">
              <li>Owners must verify their account with a 6-digit OTP before submitting a restaurant.</li>
              <li>New submissions begin in <strong>Pending</strong> status until reviewed by a Platform Admin.</li>
              <li>If marked <strong>Changes Required</strong>, review the admin notes, update your profile, and click <strong>Resubmit</strong>.</li>
              <li>Once <strong>Approved (Active)</strong>, the Menu Builder, Templates, Bulk Import, and QR Generator unlock.</li>
            </ul>
          </section>

          <section className="rounded-2xl border border-stone-200 bg-white p-6">
            <h2 className="text-lg font-bold">2. QR Printing Checklist (FR-QR-06)</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-stone-700">
              <li>Always preserve the quiet white margin around the QR code.</li>
              <li>Print at a minimum physical size of <strong>2.5 × 2.5 cm</strong> (recommended 5 × 5 cm for table tents).</li>
              <li>Use dark foreground on light background for reliable scanning in dim dining rooms.</li>
              <li>Always test-scan one sample print with both iOS and Android cameras before bulk printing.</li>
              <li>Your QR URL stays permanent even when you update menu items, prices, or templates.</li>
            </ul>
          </section>

          <section className="rounded-2xl border border-stone-200 bg-white p-6">
            <h2 className="text-lg font-bold">3. Demo Accounts (Local Evaluation)</h2>
            <div className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
              <div className="rounded-xl bg-stone-50 p-3">
                <p className="font-bold">Owner (Active + Pending)</p>
                <p className="text-xs text-stone-600">anita@cafe.local</p>
                <p className="text-xs text-stone-600">Owner@123456</p>
              </div>
              <div className="rounded-xl bg-stone-50 p-3">
                <p className="font-bold">Owner (Changes Required)</p>
                <p className="text-xs text-stone-600">rahul@hotel.local</p>
                <p className="text-xs text-stone-600">Owner@123456</p>
              </div>
              <div className="rounded-xl bg-stone-50 p-3">
                <p className="font-bold">Platform Admin</p>
                <p className="text-xs text-stone-600">admin@qrmenu.local</p>
                <p className="text-xs text-stone-600">Admin@123456</p>
              </div>
            </div>
            <div className="mt-4">
              <Link href="/auth/login" className="text-sm font-bold text-brand-600 hover:underline">
                Go to Sign In →
              </Link>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
