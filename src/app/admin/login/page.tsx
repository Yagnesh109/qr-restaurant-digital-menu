"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ShieldAlert } from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
    <div className="flex min-h-screen flex-col items-center justify-center bg-stone-50 px-4 py-12">
      <Link href="/" className="mb-6 text-xl font-extrabold tracking-tight text-stone-900">
        MenuPulse
      </Link>

      <div className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-7 shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-100 text-brand-600">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-stone-900">
              Platform Admin Console
            </h1>
          </div>
        </div>
        <p className="mt-2 text-sm text-stone-600">
          Restricted internal portal. Admin accounts cannot be self-registered.
        </p>

        {error && (
          <div className="mt-4 rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-stone-700">
              Admin Email
            </label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-stone-700">
              Password
            </label>
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-brand-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-brand-600 py-3 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {loading ? "Authenticating..." : "Sign In as Admin"}
          </button>
        </form>

        <div className="mt-5 rounded-2xl border border-stone-200 bg-stone-50 p-3.5 text-xs">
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
            ← Back to Public Platform
          </Link>
          <Link href="/auth/login" className="font-semibold text-brand-600 hover:underline">
            Owner Sign In →
          </Link>
        </div>
      </div>
    </div>
  );
}
