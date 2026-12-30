"use client";

import { useEffect, useState } from "react";
import { Save, UserCircle } from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { useOwner } from "@/components/owner/OwnerContext";
import { PageHeader } from "@/components/owner/ui";

export default function OwnerProfilePage() {
  const { user, refreshUser, notify, notifyError } = useOwner();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setPhone(user.phone);
    }
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), phone: phone.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        notifyError(data.error || "Could not update profile.");
      } else {
        await refreshUser();
        notify("Profile updated.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <OwnerShell breadcrumb={[{ label: "Account" }, { label: "Profile" }]}>
      <PageHeader
        title="Owner Profile"
        subtitle="Manage your personal name and contact phone number."
      />

      <form
        onSubmit={handleSave}
        className="max-w-xl space-y-5 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm"
      >
        <div className="flex items-center gap-3 border-b border-stone-100 pb-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-900 text-lg font-extrabold text-white">
            {(user?.name || "O").slice(0, 1).toUpperCase()}
          </div>
          <div>
            <p className="text-sm font-extrabold text-stone-900">{user?.name}</p>
            <p className="text-xs text-stone-500">{user?.email}</p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-stone-700">
            Full Name *
          </label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-stone-700">
            Email Address
          </label>
          <input
            disabled
            value={user?.email || ""}
            className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-sm text-stone-500"
          />
          <p className="mt-1 text-[11px] text-stone-400">
            Email is tied to your login identity and cannot be changed here.
          </p>
        </div>
        <div>
          <label className="block text-xs font-bold text-stone-700">
            Phone Number *
          </label>
          <input
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : "Save Profile"}
        </button>

        <p className="flex items-center gap-1.5 text-[11px] text-stone-400">
          <UserCircle className="h-3.5 w-3.5" /> Role: Restaurant Owner
        </p>
      </form>
    </OwnerShell>
  );
}
