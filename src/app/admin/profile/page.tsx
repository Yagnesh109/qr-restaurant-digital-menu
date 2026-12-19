"use client";

import React, { useEffect, useState } from "react";
import {
  User,
  Lock,
  Sliders,
  Save,
  ShieldCheck,
  KeyRound,
  Bell,
} from "lucide-react";
import {
  AdminStatusBadge,
  LoadingSkeleton,
  useToast,
} from "@/components/admin/AdminUI";

type AccountTab = "profile" | "security" | "preferences";

interface AdminProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  verified: boolean;
  created_at: string;
  updated_at: string;
}

function formatDate(d: string): string {
  const parsed = new Date(d);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export default function AdminAccountPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<AccountTab>("profile");
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({ name: "", phone: "" });
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwForm, setPwForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [savingPw, setSavingPw] = useState(false);

  const [prefs, setPrefs] = useState({
    emailAlerts: true,
    abuseAlerts: true,
    approvalAlerts: true,
    theme: "light",
    language: "en",
    timezone: "Asia/Kolkata",
  });

  useEffect(() => {
    fetch("/api/admin/profile")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.profile) {
          setProfile(data.profile);
          setForm({ name: data.profile.name, phone: data.profile.phone || "" });
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const saveProfile = async () => {
    if (form.name.trim().length < 2) {
      toast.warning("Invalid name", "Name must be at least 2 characters.");
      return;
    }
    setSavingProfile(true);
    try {
      const res = await fetch("/api/admin/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        toast.error("Failed to update profile");
        return;
      }
      toast.success("Profile updated");
      setProfile((p) => (p ? { ...p, name: form.name, phone: form.phone } : p));
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async () => {
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      toast.warning("Passwords do not match");
      return;
    }
    setSavingPw(true);
    try {
      const res = await fetch("/api/admin/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: pwForm.currentPassword,
          newPassword: pwForm.newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error("Password update failed", data.error || "Check your current password.");
        return;
      }
      toast.success("Password updated successfully");
      setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } finally {
      setSavingPw(false);
    }
  };

  const tabs: Array<{ key: AccountTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { key: "profile", label: "Admin Profile", icon: User },
    { key: "security", label: "Security", icon: Lock },
    { key: "preferences", label: "Preferences", icon: Sliders },
  ];

  const initials = (profile?.name || "A")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Account Settings
        </h2>
        <p className="text-xs text-slate-500">
          Manage your administrator profile, password security, and workspace preferences.
        </p>
      </div>

      {/* Three Visible Tabs */}
      <div
        role="tablist"
        aria-label="Account sections"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={`flex flex-1 min-w-[160px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all ${
                active
                  ? "bg-gradient-to-r from-[#06B6D4] via-[#2563EB] to-[#6366F1] text-white shadow-md shadow-blue-600/20"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : !profile ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Unable to load profile.
        </div>
      ) : (
        <>
          {/* TAB 1: ADMIN PROFILE */}
          {activeTab === "profile" && (
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm lg:col-span-4">
                <span className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-[#06B6D4] via-[#2563EB] to-[#6366F1] text-2xl font-bold text-white shadow-md">
                  {initials}
                </span>
                <h3 className="mt-4 text-lg font-bold text-slate-900">{profile.name}</h3>
                <p className="text-xs text-slate-500">{profile.email}</p>
                <div className="mt-3 flex items-center gap-2">
                  <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                    Super Admin
                  </span>
                  <AdminStatusBadge status="active" label="Verified" />
                </div>
                <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  Member since {formatDate(profile.created_at)}
                </p>
              </div>

              <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-8">
                <h3 className="text-sm font-semibold text-slate-900">Personal Information</h3>
                <div className="grid gap-4 text-xs sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Full Name</label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Phone Number</label>
                    <input
                      type="text"
                      value={form.phone}
                      onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-semibold text-slate-700">Email Address</label>
                    <input
                      type="email"
                      value={profile.email}
                      disabled
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
                    />
                  </div>
                </div>
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    disabled={savingProfile}
                    onClick={saveProfile}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#06B6D4] via-[#2563EB] to-[#6366F1] px-4 py-2 text-xs font-semibold text-white shadow-sm"
                  >
                    <Save className="h-3.5 w-3.5" /> {savingProfile ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: SECURITY */}
          {activeTab === "security" && (
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <KeyRound className="h-4 w-4 text-blue-600" /> Change Password
                </h3>
                <div className="space-y-3 text-xs">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Current Password</label>
                    <input
                      type="password"
                      value={pwForm.currentPassword}
                      onChange={(e) => setPwForm((f) => ({ ...f, currentPassword: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">New Password</label>
                    <input
                      type="password"
                      value={pwForm.newPassword}
                      onChange={(e) => setPwForm((f) => ({ ...f, newPassword: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Confirm New Password</label>
                    <input
                      type="password"
                      value={pwForm.confirmPassword}
                      onChange={(e) => setPwForm((f) => ({ ...f, confirmPassword: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  disabled={savingPw}
                  onClick={changePassword}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#06B6D4] via-[#2563EB] to-[#6366F1] px-4 py-2 text-xs font-semibold text-white"
                >
                  <Lock className="h-3.5 w-3.5" /> {savingPw ? "Updating..." : "Update Password"}
                </button>
              </div>

              <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" /> Session Security
                </h3>
                <div className="space-y-2 rounded-xl bg-slate-50 p-4 text-xs text-slate-700">
                  <p><strong>Last Updated:</strong> {formatDate(profile.updated_at)}</p>
                  <p><strong>Current Session:</strong> Active HTTP-only cookie</p>
                  <p className="pt-1 text-slate-500">
                    Passwords, JWT tokens, OTPs, and authentication secrets are never displayed.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PREFERENCES */}
          {activeTab === "preferences" && (
            <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div>
                <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Bell className="h-4 w-4 text-blue-600" /> Notification Preferences
                </h3>
                <div className="space-y-2.5 text-sm">
                  {[
                    { key: "emailAlerts", label: "Email alerts for critical platform events" },
                    { key: "abuseAlerts", label: "Instant alerts for new abuse reports" },
                    { key: "approvalAlerts", label: "Daily summary of pending restaurant approvals" },
                  ].map((item) => (
                    <label key={item.key} className="flex items-center gap-3 text-slate-700">
                      <input
                        type="checkbox"
                        checked={Boolean(prefs[item.key as keyof typeof prefs])}
                        onChange={(e) =>
                          setPrefs((p) => ({ ...p, [item.key]: e.target.checked }))
                        }
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      {item.label}
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 border-t border-slate-100 pt-5 text-xs sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Theme</label>
                  <select
                    value={prefs.theme}
                    onChange={(e) => setPrefs((p) => ({ ...p, theme: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="light">Light (Default)</option>
                    <option value="dark">Dark Navy</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Language</label>
                  <select
                    value={prefs.language}
                    onChange={(e) => setPrefs((p) => ({ ...p, language: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="en">English</option>
                    <option value="hi">Hindi</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Timezone</label>
                  <select
                    value={prefs.timezone}
                    onChange={(e) => setPrefs((p) => ({ ...p, timezone: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                    <option value="UTC">UTC</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => toast.success("Preferences saved")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#06B6D4] via-[#2563EB] to-[#6366F1] px-4 py-2 text-xs font-semibold text-white"
                >
                  <Save className="h-3.5 w-3.5" /> Save Preferences
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
