"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Mail,
  Phone,
  ShieldCheck,
  User,
} from "lucide-react";
import { AuthSplitShell } from "@/components/AuthSplitShell";

export default function RegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState<"register" | "verify">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState("");
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed.");
      } else {
        setDevOtp(data.devOtp || null);
        setInfo(data.message);
        setStep("verify");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify", email, otp }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Verification failed.");
      } else {
        router.push("/dashboard/onboarding");
      }
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError(null);
    const res = await fetch("/api/auth/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "resend", email }),
    });
    const data = await res.json();
    if (res.ok) {
      setDevOtp(data.devOtp || null);
      setInfo(data.message);
    } else {
      setError(data.error || "Could not resend OTP.");
    }
  };

  return (
    <AuthSplitShell
      role="owner"
      activeTab="register"
      title="Create Account"
    >
      {step === "register" ? (
        <>
          {error && (
            <div className="mb-4 rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleRegister} className="space-y-4">
            <div className="relative border-b border-stone-300 focus-within:border-brand-600">
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full Name (e.g. Anita Verma)"
                aria-label="Full Name"
                className="w-full bg-transparent py-2.5 pr-8 text-sm text-stone-900 placeholder-stone-400 outline-none"
              />
              <User className="pointer-events-none absolute right-1 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            </div>

            <div className="relative border-b border-stone-300 focus-within:border-brand-600">
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Work Email"
                aria-label="Work Email"
                className="w-full bg-transparent py-2.5 pr-8 text-sm text-stone-900 placeholder-stone-400 outline-none"
              />
              <Mail className="pointer-events-none absolute right-1 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            </div>

            <div className="relative border-b border-stone-300 focus-within:border-brand-600">
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Mobile Number"
                aria-label="Mobile Number"
                className="w-full bg-transparent py-2.5 pr-8 text-sm text-stone-900 placeholder-stone-400 outline-none"
              />
              <Phone className="pointer-events-none absolute right-1 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            </div>

            <div className="relative border-b border-stone-300 focus-within:border-brand-600">
              <input
                required
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (8+ chars, letter & number)"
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

            <button
              type="submit"
              disabled={loading}
              className="mt-2 w-full rounded-full bg-brand-600 py-3 text-xs font-extrabold uppercase tracking-widest text-white shadow-md transition hover:bg-brand-700 disabled:opacity-60"
            >
              {loading ? "Creating account..." : "Continue & Verify OTP"}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-stone-600">
            Already registered?{" "}
            <Link
              href="/auth/login"
              className="font-bold text-brand-600 hover:underline"
            >
              Sign In
            </Link>
          </p>
        </>
      ) : (
        <>
          <div className="mb-3 flex items-center gap-2 text-xs text-stone-600">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>
              Enter the 6-digit OTP sent to <strong>{email}</strong>.
            </span>
          </div>

          {devOtp && (
            <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <strong>Sandbox OTP Preview:</strong>{" "}
              <span className="font-mono text-sm font-bold">{devOtp}</span>
            </div>
          )}

          {info && (
            <div className="mb-3 flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{info}</span>
            </div>
          )}

          {error && (
            <div className="mb-3 rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleVerify} className="space-y-5">
            <div className="border-b border-stone-300 focus-within:border-brand-600">
              <input
                required
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                aria-label="6-Digit OTP"
                className="w-full bg-transparent py-2.5 text-center font-mono text-lg tracking-widest text-stone-900 placeholder-stone-400 outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-brand-600 py-3 text-xs font-extrabold uppercase tracking-widest text-white shadow-md transition hover:bg-brand-700 disabled:opacity-60"
            >
              {loading ? "Verifying..." : "Verify & Create Restaurant"}
            </button>
          </form>

          <button
            type="button"
            onClick={handleResend}
            className="mt-4 w-full text-center text-xs font-semibold text-stone-600 hover:text-stone-900"
          >
            Didn&apos;t receive OTP? Resend Code
          </button>
        </>
      )}
    </AuthSplitShell>
  );
}
