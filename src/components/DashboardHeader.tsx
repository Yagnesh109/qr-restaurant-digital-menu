"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

export function DashboardHeader({
  title,
  isAdmin = false,
}: {
  title: string;
  userEmail?: string;
  isAdmin?: boolean;
}) {
  const router = useRouter();

  const handleLogout = async () => {
    await fetch(`/api/auth/logout?portal=${isAdmin ? "admin" : "owner"}`, {
      method: "POST",
    });
    router.push(isAdmin ? "/admin/login" : "/auth/login");
  };

  return (
    <header className="border-b border-stone-200 bg-white">
      <div className="flex w-full items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <Link
            href={isAdmin ? "/admin" : "/dashboard"}
            className="flex items-center"
          >
            <span className="font-extrabold text-stone-900">{title}</span>
          </Link>
        </div>

        <div className="flex items-center gap-3">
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
