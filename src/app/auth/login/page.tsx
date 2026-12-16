"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff, KeyRound, Mail } from "lucide-react";
import { AuthSplitShell } from "@/components/AuthSplitShell";

export default function OwnerLoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "reset-req" | "reset-confirm">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
    <AuthSplitShell
      role="owner"
      activeTab="login"
      title="Owner Sign In"
    >
      {mode === "login" && (
        <>
          {error && (
            <div className="mb-4 rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}
          {message && (
            <div className="mb-4 rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
              {message}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            <div className="relative border-b border-stone-300 focus-within:border-brand-600">
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                aria-label="Email"
                className="w-full bg-transparent py-2.5 pr-8 text-sm text-stone-900 placeholder-stone-400 outline-none"
              />
              <Mail className="pointer-events-none absolute right-1 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            </div>

            <div className="relative border-b border-stone-300 focus-within:border-brand-600">
              <input
                required
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                aria-label="Password"
                className="w-full bg-transparent py-2.5 pr-8 text-sm text-stone-900 placeholder-stone-400 outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-1 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
              >
                {showPassword ? (
                  <Eye className="h-4 w-4" />
                ) : (
                  <EyeOff className="h-4 w-4" />
                )}
              </button>
            </div>

            <div className="flex justify-end">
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

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-brand-600 py-3 text-xs font-extrabold uppercase tracking-widest text-white shadow-md transition hover:bg-brand-700 disabled:opacity-60"
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>

          {/* Quick Demo Credentials */}
          <div className="mt-5 rounded-2xl border border-stone-200 bg-stone-50 p-3 text-xs">
            <p className="font-bold text-stone-700">Demo Owner Accounts:</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setEmail("anita@cafe.local");
                  setPassword("Owner@123456");
                }}
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 font-semibold text-stone-700 hover:bg-stone-100"
              >
                Anita (Active)
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail("rahul@hotel.local");
                  setPassword("Owner@123456");
                }}
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 font-semibold text-stone-700 hover:bg-stone-100"
              >
                Rahul (Changes Req)
              </button>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between text-xs text-stone-600">
            <span>
              New user?{" "}
              <Link
                href="/auth/register"
                className="font-bold text-brand-600 hover:underline"
              >
                Register
              </Link>
            </span>
            <Link href="/admin/login" className="hover:text-stone-900 hover:underline">
              Admin Portal →
            </Link>
          </div>
        </>
      )}

      {mode === "reset-req" && (
        <>
          <div className="mb-3 flex items-center gap-2 text-xs text-stone-600">
            <KeyRound className="h-4 w-4 text-brand-600" />
            <span>We&apos;ll send a 6-digit OTP to your email.</span>
          </div>
          {error && (
            <div className="mb-3 rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}
          <form onSubmit={handleRequestReset} className="space-y-5">
            <div className="relative border-b border-stone-300 focus-within:border-brand-600">
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@restaurant.com"
                className="w-full bg-transparent py-2.5 pr-8 text-sm text-stone-900 placeholder-stone-400 outline-none"
              />
              <Mail className="pointer-events-none absolute right-1 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-brand-600 py-3 text-xs font-extrabold uppercase tracking-widest text-white shadow-md hover:bg-brand-700"
            >
              Send Reset OTP
            </button>
            <button
              type="button"
              onClick={() => setMode("login")}
              className="w-full text-xs font-semibold text-stone-500 hover:text-stone-800"
            >
              ← Back to Sign In
            </button>
          </form>
        </>
      )}

      {mode === "reset-confirm" && (
        <>
          {devOtp && (
            <div className="mb-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
              <strong>Sandbox Reset OTP:</strong>{" "}
              <span className="font-mono font-bold">{devOtp}</span>
            </div>
          )}
          {error && (
            <div className="mb-3 rounded-xl bg-red-50 p-3 text-xs text-red-700">
              {error}
            </div>
          )}
          <form onSubmit={handleConfirmReset} className="space-y-4">
            <div className="border-b border-stone-300 focus-within:border-brand-600">
              <input
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="6-digit OTP"
                className="w-full bg-transparent py-2.5 text-sm text-stone-900 placeholder-stone-400 outline-none"
              />
            </div>
            <div className="border-b border-stone-300 focus-within:border-brand-600">
              <input
                required
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (8+ chars, letter + number)"
                className="w-full bg-transparent py-2.5 text-sm text-stone-900 placeholder-stone-400 outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-brand-600 py-3 text-xs font-extrabold uppercase tracking-widest text-white shadow-md hover:bg-brand-700"
            >
              Update Password
            </button>
          </form>
        </>
      )}
    </AuthSplitShell>
  );
}
