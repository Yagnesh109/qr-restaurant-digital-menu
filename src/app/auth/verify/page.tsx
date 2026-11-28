"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ShieldCheck } from "lucide-react";

export default function VerifyOtpPage() {
  const router = useRouter();
  const [otp, setOtp] = useState("");
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    const res = await fetch("/api/auth/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "verify", otp }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || "Invalid OTP.");
    } else {
      router.push("/dashboard");
    }
  };

  const handleResend = async () => {
    setErr(null);
    const res = await fetch("/api/auth/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "resend" }),
    });
    const data = await res.json();
    if (res.ok) {
      setDevOtp(data.devOtp || null);
      setMsg(data.message);
    } else {
      setErr(data.error || "Please sign in first.");
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-stone-50 px-4">
      <div className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-7 shadow-sm">
        <div className="flex items-center gap-2 text-brand-600">
          <ShieldCheck className="h-6 w-6" />
          <h1 className="text-xl font-extrabold text-stone-900">
            Account Verification
          </h1>
        </div>
        <p className="mt-1 text-sm text-stone-600">
          Verify your email/phone OTP to unlock restaurant submission.
        </p>

        {devOtp && (
          <div className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
            <strong>Sandbox OTP:</strong>{" "}
            <span className="font-mono font-bold">{devOtp}</span>
          </div>
        )}
        {msg && (
          <div className="mt-3 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800">
            {msg}
          </div>
        )}
        {err && (
          <div className="mt-3 rounded-xl bg-red-50 p-3 text-xs text-red-700">
            {err}
          </div>
        )}

        <form onSubmit={handleVerify} className="mt-5 space-y-4">
          <input
            required
            maxLength={6}
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            placeholder="Enter 6-digit OTP"
            className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-center font-mono text-lg tracking-widest"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-brand-600 py-3 text-sm font-bold text-white"
          >
            Verify Account
          </button>
        </form>

        <div className="mt-4 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={handleResend}
            className="font-semibold text-brand-600 hover:underline"
          >
            Send / Resend OTP
          </button>
          <Link href="/dashboard" className="text-stone-500 hover:underline">
            Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
