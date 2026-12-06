"use client";

import Link from "next/link";
import { Menu, X } from "lucide-react";
import { useState } from "react";

export function Navbar({
  user,
}: {
  user?: { name: string; role: "owner" | "admin" } | null;
}) {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center">
          <span className="text-lg font-bold tracking-tight text-stone-900">
            MenuPulse
          </span>
        </Link>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <Link
              href={user.role === "admin" ? "/admin" : "/dashboard"}
              className="rounded-xl bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-800"
            >
              {user.role === "admin" ? "Admin Console" : "Owner Dashboard"}
            </Link>
          ) : (
            <>
              <Link
                href="/admin/login"
                className="text-xs font-medium text-stone-500 hover:text-stone-800"
              >
                Admin
              </Link>
              <Link
                href="/auth/login"
                className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
              >
                Create Free Menu
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="rounded-lg p-2 text-stone-600 hover:bg-stone-100 md:hidden"
          aria-label="Toggle navigation"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-stone-200 bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3 text-sm font-medium text-stone-700">
            {user ? (
              <Link
                href={user.role === "admin" ? "/admin" : "/dashboard"}
                onClick={() => setOpen(false)}
                className="rounded-xl bg-stone-900 px-4 py-2.5 text-center font-semibold text-white"
              >
                {user.role === "admin" ? "Admin Console" : "Owner Dashboard"}
              </Link>
            ) : (
              <div className="flex flex-col gap-2">
                <Link
                  href="/auth/login"
                  onClick={() => setOpen(false)}
                  className="rounded-xl bg-brand-600 px-4 py-2.5 text-center font-semibold text-white"
                >
                  Create Free Menu
                </Link>
                <Link
                  href="/admin/login"
                  onClick={() => setOpen(false)}
                  className="py-1 text-center text-xs text-stone-500"
                >
                  Admin Portal Login
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
