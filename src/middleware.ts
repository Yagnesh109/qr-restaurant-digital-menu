import { NextRequest, NextResponse } from "next/server";
import { decodeMaskedTarget, encodeMaskedTarget } from "@/lib/url-mask";

const ACCESS_COOKIE = "qrmenu_access";
const REFRESH_COOKIE = "qrmenu_refresh";
const ADMIN_ACCESS_COOKIE = "qrmenu_admin_access";
const ADMIN_REFRESH_COOKIE = "qrmenu_admin_refresh";

function hasSessionCookie(req: NextRequest): boolean {
  return Boolean(
    req.cookies.get(ACCESS_COOKIE)?.value || req.cookies.get(REFRESH_COOKIE)?.value
  );
}

function hasAdminSessionCookie(req: NextRequest): boolean {
  return Boolean(
    req.cookies.get(ADMIN_ACCESS_COOKIE)?.value ||
      req.cookies.get(ADMIN_REFRESH_COOKIE)?.value ||
      hasSessionCookie(req)
  );
}

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  // 1. Handle masked /v/<token> routes
  if (pathname.startsWith("/v/")) {
    if (!hasSessionCookie(req)) {
      return NextResponse.redirect(new URL("/auth/login", req.url));
    }

    const token = pathname.slice(3).split("/")[0];
    const decoded = token ? decodeMaskedTarget(token) : null;
    if (!decoded) {
      return NextResponse.redirect(new URL("/dashboard", req.url));
    }

    const targetPath =
      decoded.type === "r"
        ? `/dashboard/restaurants/${decoded.id}${search}`
        : decoded.type === "o"
          ? `/dashboard/orders?restaurantId=${encodeURIComponent(decoded.id)}${search ? `&${search.slice(1)}` : ""}`
          : `/dashboard/menus/${decoded.id}${search}`;

    return NextResponse.rewrite(new URL(targetPath, req.url));
  }

  // 2. Redirect direct /dashboard/restaurants/<id> or /dashboard/menus/<id> to masked /v/<token>
  const restaurantMatch = pathname.match(/^\/dashboard\/restaurants\/([^/]+)\/?$/);
  if (restaurantMatch) {
    if (!hasSessionCookie(req)) {
      return NextResponse.redirect(new URL("/auth/login", req.url));
    }
    const token = encodeMaskedTarget("r", restaurantMatch[1]);
    return NextResponse.redirect(new URL(`/v/${token}${search}`, req.url));
  }

  const menuMatch = pathname.match(/^\/dashboard\/menus\/([^/]+)\/?$/);
  if (menuMatch) {
    if (!hasSessionCookie(req)) {
      return NextResponse.redirect(new URL("/auth/login", req.url));
    }
    const token = encodeMaskedTarget("m", menuMatch[1]);
    return NextResponse.redirect(new URL(`/v/${token}${search}`, req.url));
  }

  if (pathname === "/dashboard/orders" || pathname === "/dashboard/orders/") {
    if (!hasSessionCookie(req)) {
      return NextResponse.redirect(new URL("/auth/login", req.url));
    }
    const restaurantId = req.nextUrl.searchParams.get("restaurantId");
    if (restaurantId) {
      const token = encodeMaskedTarget("o", restaurantId);
      const nextParams = new URLSearchParams(req.nextUrl.searchParams);
      nextParams.delete("restaurantId");
      const remainingSearch = nextParams.toString();
      const suffix = remainingSearch ? `?${remainingSearch}` : "";
      return NextResponse.redirect(new URL(`/v/${token}${suffix}`, req.url));
    }
  }

  // 3. Protect other /dashboard routes
  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
    if (!hasSessionCookie(req)) {
      return NextResponse.redirect(new URL("/auth/login", req.url));
    }
  }

  // 4. Protect /admin routes (except /admin/login)
  if (
    (pathname === "/admin" || pathname.startsWith("/admin/")) &&
    !pathname.startsWith("/admin/login")
  ) {
    if (!hasAdminSessionCookie(req)) {
      return NextResponse.redirect(new URL("/admin/login", req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/v/:path*", "/dashboard/:path*", "/admin/:path*"],
};
