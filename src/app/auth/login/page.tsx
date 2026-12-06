"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { QrCode, KeyRound } from "lucide-react";

export default function OwnerLoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "reset-req" | "reset-confirm">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, portal: "owner" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
      } else {
        router.push(data.user.role === "admin" ? "/admin" : "/dashboard");
      }
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step: "request", email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed.");
      } else {
        setDevOtp(data.devOtp || null);
        setMessage(data.message);
        setMode("reset-confirm");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step: "confirm", email, otp, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed.");
      } else {
        setMessage(data.message);
        setMode("login");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-stone-50 px-4 py-12">
      <Link href="/" className="mb-6 flex items-center gap-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
          <QrCode className="h-5 w-5" />
        </div>
        <span className="text-xl font-extrabold text-stone-900">MenuPulse QR</span>
      </Link>

      <div className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-7 shadow-sm">
        {mode === "login" && (
          <>
            <h1 className="text-2xl font-extrabold text-stone-900">Owner Sign In</h1>
            <p className="mt-1 text-sm text-stone-600">
              Manage your restaurants, menus, themes, and QR codes.
            </p>

            {error && (
              <div className="mt-4 rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">
                {error}
              </div>
            )}
            {message && (
              <div className="mt-4 rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                {message}
              </div>
            )}

            <form onSubmit={handleLogin} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-700">Email</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
                />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-stone-700">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setMode("reset-req");
                    }}
                    className="text-xs font-semibold text-brand-600 hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-brand-600 py-3 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {loading ? "Signing in..." : "Sign In to Dashboard"}
              </button>
            </form>

            {/* Quick Demo Credentials */}
            <div className="mt-5 rounded-2xl border border-stone-200 bg-stone-50 p-3.5 text-xs">
              <p className="font-bold text-stone-700">Demo Owner Accounts:</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEmail("anita@cafe.local");
                    setPassword("Owner@123456");
                  }}
                  className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 font-semibold hover:bg-stone-100"
                >
                  Anita (Active + Pending)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmail("rahul@hotel.local");
                    setPassword("Owner@123456");
                  }}
                  className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 font-semibold hover:bg-stone-100"
                >
                  Rahul (Changes Required)
                </button>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between text-xs text-stone-600">
              <span>
                New user?{" "}
                <Link href="/auth/register" className="font-bold text-brand-600 hover:underline">
                  Register
                </Link>
              </span>
              <Link href="/admin/login" className="hover:underline">
                Admin Portal →
              </Link>
            </div>
          </>
        )}

        {mode === "reset-req" && (
          <>
            <div className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-brand-600" />
              <h1 className="text-xl font-extrabold">Reset Password</h1>
            </div>
            <p className="mt-1 text-sm text-stone-600">
              We&apos;ll send a 6-digit OTP to your email.
            </p>
            <form onSubmit={handleRequestReset} className="mt-5 space-y-4">
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@restaurant.com"
                className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-brand-600 py-3 text-sm font-bold text-white"
              >
                Send Reset OTP
              </button>
              <button
                type="button"
                onClick={() => setMode("login")}
                className="w-full text-xs font-semibold text-stone-500"
              >
                Back to Sign In
              </button>
            </form>
          </>
        )}

        {mode === "reset-confirm" && (
          <>
            <h1 className="text-xl font-extrabold">Enter Reset OTP</h1>
            {devOtp && (
              <div className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
                <strong>Sandbox Reset OTP:</strong>{" "}
                <span className="font-mono font-bold">{devOtp}</span>
              </div>
            )}
            {error && (
              <div className="mt-3 rounded-xl bg-red-50 p-3 text-xs text-red-700">
                {error}
              </div>
            )}
            <form onSubmit={handleConfirmReset} className="mt-4 space-y-3">
              <input
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="6-digit OTP"
                className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm"
              />
              <input
                required
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (8+ chars, letter + number)"
                className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-brand-600 py-3 text-sm font-bold text-white"
              >
                Update Password
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
