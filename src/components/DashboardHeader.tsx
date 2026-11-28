"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { QrCode, LogOut, HelpCircle } from "lucide-react";

export function DashboardHeader({
  title,
  userEmail,
  isAdmin = false,
}: {
  title: string;
  userEmail?: string;
  isAdmin?: boolean;
}) {
  const router = useRouter();

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push(isAdmin ? "/admin/login" : "/auth/login");
  };

  return (
    <header className="border-b border-stone-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            href={isAdmin ? "/admin" : "/dashboard"}
            className="flex items-center gap-2"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-600 text-white">
              <QrCode className="h-4 w-4" />
            </div>
            <span className="font-extrabold text-stone-900">{title}</span>
          </Link>
        </div>

        <div className="flex items-center gap-3">
          {userEmail && (
            <span className="hidden text-xs font-medium text-stone-500 sm:inline">
              {userEmail}
            </span>
          )}
          <Link
            href="/help"
            className="inline-flex items-center gap-1 rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-100"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Help</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
