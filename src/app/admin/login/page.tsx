"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff, Mail, ShieldAlert } from "lucide-react";
import { AuthSplitShell } from "@/components/AuthSplitShell";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, portal: "admin" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Admin sign in failed.");
      } else {
        router.push("/admin");
      }
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthSplitShell
      role="admin"
      title="Admin Sign In"
    >
      <div className="mb-4 flex items-center justify-center gap-1.5 text-xs font-medium text-stone-500">
        <ShieldAlert className="h-3.5 w-3.5 text-brand-600" />
        <span>Restricted internal portal</span>
      </div>

      {error && (
        <div className="mb-4 rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="relative border-b border-stone-300 focus-within:border-stone-900">
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Admin Email"
            aria-label="Admin Email"
            className="w-full bg-transparent py-2.5 pr-8 text-sm text-stone-900 placeholder-stone-400 outline-none"
          />
          <Mail className="pointer-events-none absolute right-1 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
        </div>

        <div className="relative border-b border-stone-300 focus-within:border-stone-900">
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

        <button
          type="submit"
          disabled={loading}
          className="mt-2 w-full rounded-full bg-stone-900 py-3 text-xs font-extrabold uppercase tracking-widest text-white shadow-md transition hover:bg-stone-800 disabled:opacity-60"
        >
          {loading ? "Authenticating..." : "Sign In as Admin"}
        </button>
      </form>

      <div className="mt-5 rounded-2xl border border-stone-200 bg-stone-50 p-3 text-xs">
        <p className="font-bold text-stone-700">Demo Admin Credentials:</p>
        <button
          type="button"
          onClick={() => {
            setEmail("admin@qrmenu.local");
            setPassword("Admin@123456");
          }}
          className="mt-2 rounded-lg border border-stone-300 bg-white px-2.5 py-1 font-semibold text-stone-800 hover:bg-stone-100"
        >
          Fill Meera (admin@qrmenu.local)
        </button>
      </div>

      <div className="mt-5 flex items-center justify-between text-xs text-stone-600">
        <Link href="/" className="hover:text-stone-900 hover:underline">
          ← Public Platform
        </Link>
        <Link href="/auth/login" className="font-semibold text-brand-600 hover:underline">
          Owner Sign In →
        </Link>
      </div>
    </AuthSplitShell>
  );
}
