import Link from "next/link";
import { AlertCircle, Clock, Store } from "lucide-react";
import { PublicMenuView } from "@/components/PublicMenuView";
import type { PublicLookupResult } from "@/lib/menu-service";

export function renderPublicResult(
  result: PublicLookupResult,
  options: { menuId?: string; tableLabel?: string | null }
) {
  if (result.state === "not_found") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-stone-50 px-4 text-center">
        <Store className="h-12 w-12 text-stone-400" />
        <h1 className="mt-4 text-2xl font-bold text-stone-900">
          Menu Not Found
        </h1>
        <p className="mt-2 max-w-sm text-sm text-stone-600">
          We could not find a restaurant matching this QR link. Please check the
          code with your server.
        </p>
        <Link
          href="/"
          className="mt-6 rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Back to MenuPulse
        </Link>
      </div>
    );
  }

  if (result.state === "unavailable") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-stone-50 px-4 text-center">
        <AlertCircle className="h-12 w-12 text-amber-500" />
        <h1 className="mt-4 text-2xl font-bold text-stone-900">
          Menu Currently Unavailable
        </h1>
        <p className="mt-2 max-w-sm text-sm text-stone-600">
          <strong>{result.restaurantName}</strong>&apos;s digital menu is
          currently{" "}
          {result.reason === "pending"
            ? "awaiting verification"
            : "unavailable"}
          . Please ask your server for assistance.
        </p>
      </div>
    );
  }

  if (result.state === "not_published") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-stone-50 px-4 text-center">
        <Clock className="h-12 w-12 text-brand-500" />
        <h1 className="mt-4 text-2xl font-bold text-stone-900">
          {result.restaurantName}
        </h1>
        <p className="mt-2 max-w-sm text-sm text-stone-600">
          This restaurant is active, and their digital menu is being prepared.
          Check back shortly!
        </p>
      </div>
    );
  }

  return (
    <PublicMenuView
      initialMenus={result.menus}
      initialMenuId={options.menuId || result.activeMenu.menuId}
      tableLabel={options.tableLabel}
    />
  );
}
