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
    <div className="flex min-h-screen flex-col items-center justify-center bg-stone-950 px-4 py-12 text-white">
      <div className="w-full max-w-md rounded-3xl border border-stone-800 bg-stone-900 p-7 shadow-2xl">
        <div className="flex items-center gap-2.5 text-brand-400">
          <ShieldAlert className="h-6 w-6" />
          <h1 className="text-xl font-extrabold text-white">
            Platform Admin Console
          </h1>
        </div>
        <p className="mt-1 text-xs text-stone-400">
          Restricted internal portal. Admin accounts cannot be self-registered.
        </p>

        {error && (
          <div className="mt-4 rounded-xl bg-red-950/70 p-3 text-xs font-semibold text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-stone-300">
              Admin Email
            </label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-700 bg-stone-800 px-3.5 py-2.5 text-sm text-white outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-stone-300">
              Password
            </label>
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-700 bg-stone-800 px-3.5 py-2.5 text-sm text-white outline-none focus:border-brand-500"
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

        <div className="mt-5 rounded-xl border border-stone-800 bg-stone-950/60 p-3 text-xs text-stone-400">
          <p className="font-semibold text-stone-300">Demo Admin Credentials:</p>
          <button
            type="button"
            onClick={() => {
              setEmail("admin@qrmenu.local");
              setPassword("Admin@123456");
            }}
            className="mt-1.5 rounded-lg border border-stone-700 bg-stone-800 px-2.5 py-1 font-semibold text-stone-200 hover:bg-stone-700"
          >
            Fill Meera (admin@qrmenu.local)
          </button>
        </div>

        <div className="mt-5 text-center text-xs text-stone-500">
          <Link href="/" className="hover:text-stone-300">
            ← Back to Public Platform
          </Link>
        </div>
      </div>
    </div>
  );
}
