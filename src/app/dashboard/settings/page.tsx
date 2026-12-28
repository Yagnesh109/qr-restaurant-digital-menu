"use client";

import { useState } from "react";
import { Lock, ShieldCheck } from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { useOwner } from "@/components/owner/OwnerContext";
import { PageHeader } from "@/components/owner/ui";

export default function AccountSettingsPage() {
  const { user, notify, notifyError } = useOwner();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      notifyError("New passwords do not match.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notifyError(data.error || "Password update failed.");
      } else {
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        notify("Password updated successfully.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <OwnerShell
      breadcrumb={[{ label: "Account" }, { label: "Account Settings" }]}
    >
      <PageHeader
        title="Account Settings"
        subtitle="Manage your password and account security."
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handlePasswordChange}
          className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm lg:col-span-7"
        >
          <h2 className="flex items-center gap-2 text-base font-extrabold text-stone-900">
            <Lock className="h-4 w-4 text-brand-600" /> Change Password
          </h2>
          <p className="text-xs text-stone-500">
            Must be at least 8 characters and include a letter and a number.
          </p>

          <div>
            <label className="block text-xs font-bold text-stone-700">
              Current Password *
            </label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-stone-700">
              New Password *
            </label>
            <input
              type="password"
              required
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-stone-700">
              Confirm New Password *
            </label>
            <input
              type="password"
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-stone-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-stone-800 disabled:opacity-60"
          >
            {saving ? "Updating..." : "Update Password"}
          </button>
        </form>

        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm lg:col-span-5">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-stone-900">
            <ShieldCheck className="h-4 w-4 text-emerald-600" /> Security Summary
          </h3>
          <div className="mt-4 space-y-3 text-xs">
            <div className="flex justify-between border-b border-stone-100 pb-2">
              <span className="text-stone-500">Account Email</span>
              <span className="font-semibold text-stone-900">{user?.email}</span>
            </div>
            <div className="flex justify-between border-b border-stone-100 pb-2">
              <span className="text-stone-500">Verification</span>
              <span
                className={`font-bold ${
                  user?.verified ? "text-emerald-700" : "text-amber-700"
                }`}
              >
                {user?.verified ? "Verified" : "Unverified"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Session Storage</span>
              <span className="font-semibold text-stone-700">HTTP-Only Cookie</span>
            </div>
          </div>
          <p className="mt-4 rounded-xl bg-stone-50 p-3 text-[11px] text-stone-500">
            For your security, passwords, OTPs, and session tokens are never
            displayed in the interface.
          </p>
        </div>
      </div>
    </OwnerShell>
  );
}
