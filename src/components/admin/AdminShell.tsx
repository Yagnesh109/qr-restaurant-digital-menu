"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  LayoutDashboard,
  Store,
  Users,
  CreditCard,
  BarChart3,
  Bell,
  Palette,
  ShieldCheck,
  Settings,
  User as UserIcon,
  LogOut,
  Search,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  ExternalLink,
  Flag,
} from "lucide-react";
import { AdminStatusBadge, ToastProvider } from "@/components/admin/AdminUI";

interface NavItem {
  label: string;
  href?: string;
  action?: "logout";
  icon: React.ComponentType<{ className?: string }>;
  match: (pathname: string, tab: string | null) => boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    href: "/admin",
    icon: LayoutDashboard,
    match: (p, t) => p === "/admin" && (!t || t === "overview"),
  },
  {
    label: "Business Management",
    href: "/admin/business-management",
    icon: Store,
    match: (p, t) =>
      p.startsWith("/admin/business-management") ||
      p.startsWith("/admin/restaurants") ||
      p.startsWith("/admin/pending-approvals") ||
      p.startsWith("/admin/restaurant-owners") ||
      (p === "/admin" && t === "restaurants"),
  },
  {
    label: "User Management",
    href: "/admin/users",
    icon: Users,
    match: (p) =>
      p.startsWith("/admin/users") || p.startsWith("/admin/blocked-users"),
  },
  {
    label: "Subscriptions & Revenue",
    href: "/admin/subscriptions",
    icon: CreditCard,
    match: (p) => p.startsWith("/admin/subscriptions"),
  },
  {
    label: "Analytics",
    href: "/admin/analytics",
    icon: BarChart3,
    match: (p, t) =>
      p.startsWith("/admin/analytics") || (p === "/admin" && t === "analytics"),
  },
  {
    label: "Communication",
    href: "/admin/communication",
    icon: Bell,
    match: (p) => p.startsWith("/admin/communication"),
  },
  {
    label: "Reports",
    href: "/admin/reports",
    icon: Flag,
    match: (p) => p.startsWith("/admin/reports"),
  },
  {
    label: "Customization",
    href: "/admin/customization",
    icon: Palette,
    match: (p, t) =>
      p.startsWith("/admin/customization") ||
      p.startsWith("/admin/templates") ||
      (p === "/admin" && t === "templates"),
  },
  {
    label: "Administration",
    href: "/admin/administration",
    icon: ShieldCheck,
    match: (p, t) =>
      p.startsWith("/admin/administration") ||
      p.startsWith("/admin/audit-logs") ||
      (p === "/admin" && t === "audit"),
  },
  {
    label: "System",
    href: "/admin/system",
    icon: Settings,
    match: (p) => p.startsWith("/admin/system"),
  },
  {
    label: "Account",
    href: "/admin/profile",
    icon: UserIcon,
    match: (p) => p.startsWith("/admin/profile"),
  },
  {
    label: "Sign Out",
    action: "logout",
    icon: LogOut,
    match: () => false,
  },
];

interface SearchResults {
  restaurants: Array<{ id: string; name: string; slug: string; status: string }>;
  templates: Array<{ id: string; name: string; category_tag: string; is_active: number }>;
  abuseReports: Array<{ id: string; reason: string; status: string; restaurant_name: string }>;
  auditLogs: Array<{ id: string; action: string; target_type: string; actor_email: string | null }>;
}

interface NotificationSummary {
  pendingCount: number;
  openAbuseReports: number;
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  const currentTab = searchParams.get("tab");
  const isLoginPage = pathname.startsWith("/admin/login");

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [adminUser, setAdminUser] = useState<{ name: string; email: string } | null>(null);
  const [notifications, setNotifications] = useState<NotificationSummary>({
    pendingCount: 0,
    openAbuseReports: 0,
  });
  const [openReports, setOpenReports] = useState<
    Array<{
      id: string;
      restaurant_name: string;
      reason: string;
      details: string | null;
      status: string;
      created_at: string;
    }>
  >([]);

  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SearchResults | null>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isLoginPage) return;
    let active = true;

    const loadHeaderData = async () => {
      try {
        const [meRes, ovRes, repRes] = await Promise.all([
          fetch("/api/auth/me"),
          fetch("/api/admin/overview"),
          fetch("/api/admin/abuse-reports"),
        ]);
        if (!active) return;
        if (meRes.ok) {
          const me = await meRes.json();
          if (me.user) {
            setAdminUser({ name: me.user.name || "Admin", email: me.user.email || "" });
          }
        }
        if (ovRes.ok) {
          const ov = await ovRes.json();
          if (ov.stats) {
            setNotifications({
              pendingCount: Number(ov.stats.pendingCount || 0),
              openAbuseReports: Number(ov.stats.openAbuseReports || 0),
            });
          }
        }
        if (repRes.ok) {
          const repData = await repRes.json();
          const allReps = (repData.reports || []) as Array<{
            id: string;
            restaurant_name: string;
            reason: string;
            details: string | null;
            status: string;
            created_at: string;
          }>;
          setOpenReports(allReps.filter((r) => r.status === "open"));
        }
      } catch {
        // Non-blocking header fetch
      }
    };

    loadHeaderData();
    return () => {
      active = false;
    };
  }, [isLoginPage]);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/admin/search?q=${encodeURIComponent(query.trim())}`);
        if (res.ok) {
          const data = await res.json();
          setResults({
            restaurants: data.restaurants || [],
            templates: data.templates || [],
            abuseReports: data.abuseReports || [],
            auditLogs: data.auditLogs || [],
          });
        }
      } finally {
        setSearching(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSearchOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const handleLogout = useCallback(async () => {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ portal: "admin" }),
    });
    router.push("/admin/login");
  }, [router]);

  if (isLoginPage) {
    return <ToastProvider>{children}</ToastProvider>;
  }

  const totalAlerts = notifications.pendingCount + notifications.openAbuseReports;

  const pageTitle = (() => {
    const found = NAV_ITEMS.find((item) => item.match(pathname, currentTab));
    return found ? found.label : "Dashboard";
  })();

  const hasSearchResults =
    results &&
    (results.restaurants.length > 0 ||
      results.templates.length > 0 ||
      results.abuseReports.length > 0 ||
      results.auditLogs.length > 0);

  const renderSidebarContent = (isMobile = false) => {
    const isCollapsed = isMobile ? false : collapsed;
    return (
      <div className="relative flex h-full flex-col overflow-hidden bg-[#0B1228] text-slate-200">
        {/* Subtle bottom gradient accent matching reference palette */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-tr from-[#1D4ED8]/35 via-[#5B21B6]/20 to-transparent"
        />

        {/* Logo */}
        <div
          className={`relative flex h-16 shrink-0 items-center border-b border-white/10 ${
            isCollapsed ? "justify-center px-2" : "justify-between px-4"
          }`}
        >
          <Link
            href="/admin"
            className="flex items-center gap-2.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
            onClick={() => setMobileOpen(false)}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#06B6D4] via-[#2563EB] to-[#6366F1] text-white shadow-md shadow-blue-900/50">
              <ShieldCheck className="h-5 w-5" />
            </span>
            {!isCollapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-bold tracking-tight text-white">
                  MenuPulse
                </p>
                <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-[#38BDF8]">
                  Admin Console
                </p>
              </div>
            )}
          </Link>

          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Main Navigation Menu */}
        <nav
          aria-label="Admin navigation"
          className="relative flex-1 overflow-y-auto px-3 py-4"
        >
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = item.match(pathname, currentTab);
              const badgeCount =
                item.label === "Moderation"
                  ? notifications.openAbuseReports
                  : item.label === "Business Management"
                    ? notifications.pendingCount
                    : 0;

              const itemClasses = `flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all focus:outline-none focus:ring-2 focus:ring-cyan-400 ${
                isCollapsed ? "justify-center px-2" : ""
              } ${
                active
                  ? "bg-gradient-to-r from-[#06B6D4] via-[#2563EB] to-[#6366F1] text-white shadow-md shadow-blue-950/50"
                  : item.action === "logout"
                    ? "text-rose-300 hover:bg-rose-500/15 hover:text-rose-200"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`;

              const inner = (
                <>
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active
                        ? "text-white"
                        : item.action === "logout"
                          ? "text-rose-400"
                          : "text-slate-400 group-hover:text-white"
                    }`}
                  />
                  {!isCollapsed && (
                    <>
                      <span className="truncate">{item.label}</span>
                      {badgeCount > 0 && (
                        <span
                          className={`ml-auto inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                            active
                              ? "bg-white/25 text-white"
                              : item.label === "Moderation"
                                ? "bg-rose-500/25 text-rose-200"
                                : "bg-orange-500/25 text-orange-200"
                          }`}
                        >
                          {badgeCount}
                        </span>
                      )}
                    </>
                  )}
                </>
              );

              return (
                <li
                  key={item.label}
                  className={`group relative ${
                    item.action === "logout" ? "mt-2 border-t border-white/10 pt-2" : ""
                  }`}
                >
                  {item.action === "logout" ? (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        handleLogout();
                      }}
                      title={isCollapsed ? item.label : undefined}
                      className={itemClasses}
                    >
                      {inner}
                    </button>
                  ) : (
                    <Link
                      href={item.href || "/admin"}
                      onClick={() => setMobileOpen(false)}
                      aria-current={active ? "page" : undefined}
                      title={isCollapsed ? item.label : undefined}
                      className={itemClasses}
                    >
                      {inner}
                    </Link>
                  )}
                  {/* Tooltip when collapsed */}
                  {isCollapsed && (
                    <span
                      role="tooltip"
                      className="pointer-events-none fixed left-[78px] z-50 hidden rounded-lg border border-white/10 bg-[#131C3A] px-2.5 py-1.5 text-xs font-medium text-white shadow-lg group-hover:block"
                    >
                      {item.label}
                      {badgeCount > 0 ? ` (${badgeCount})` : ""}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Collapse toggle (desktop) */}
        {!isMobile && (
          <div className="relative border-t border-white/10 p-3">
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <>
                  <ChevronLeft className="h-4 w-4" />
                  <span>Collapse</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <ToastProvider>
      <div className="flex min-h-screen bg-[#F3F6FD] text-slate-900">
        {/* Desktop Sidebar */}
        <aside
          className={`hidden shrink-0 transition-all duration-200 lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block ${
            collapsed ? "lg:w-[72px]" : "lg:w-64"
          }`}
        >
          {renderSidebarContent(false)}
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
            <div
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px]"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 h-full w-64 max-w-[85vw] shadow-2xl">
              {renderSidebarContent(true)}
            </aside>
          </div>
        )}

        {/* Main Column */}
        <div
          className={`flex min-w-0 flex-1 flex-col transition-all duration-200 ${
            collapsed ? "lg:pl-[72px]" : "lg:pl-64"
          }`}
        >
          {/* Header */}
          <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="min-w-0">
                <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-xs text-slate-500 sm:flex">
                  <Link href="/admin" className="hover:text-indigo-600">
                    Admin
                  </Link>
                  <span>/</span>
                  <span className="font-medium text-slate-700">{pageTitle}</span>
                </nav>
                <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg">
                  {pageTitle}
                </h1>
              </div>
            </div>

            {/* Global Search */}
            <div ref={searchRef} className="relative hidden w-full max-w-md md:block">
              <label htmlFor="admin-global-search" className="sr-only">
                Search restaurants, templates, abuse reports, or audit logs
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="admin-global-search"
                type="search"
                value={query}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search restaurants, templates, reports, logs..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />

              {searchOpen && query.trim().length >= 2 && (
                <div className="absolute left-0 right-0 top-full z-40 mt-2 max-h-96 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                  {searching ? (
                    <p className="px-3 py-4 text-center text-xs text-slate-500">
                      Searching...
                    </p>
                  ) : !hasSearchResults ? (
                    <p className="px-3 py-4 text-center text-xs text-slate-500">
                      No matching restaurants, templates, reports, or logs.
                    </p>
                  ) : (
                    <div className="space-y-2 text-xs">
                      {results!.restaurants.length > 0 && (
                        <div>
                          <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Restaurants
                          </p>
                          {results!.restaurants.map((r) => (
                            <Link
                              key={r.id}
                              href="/admin?tab=restaurants"
                              onClick={() => setSearchOpen(false)}
                              className="flex items-center justify-between rounded-lg px-2.5 py-2 hover:bg-slate-50"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-medium text-slate-900">{r.name}</p>
                                <p className="truncate text-slate-500">/{r.slug}</p>
                              </div>
                              <AdminStatusBadge status={r.status} />
                            </Link>
                          ))}
                        </div>
                      )}

                      {results!.templates.length > 0 && (
                        <div>
                          <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Templates
                          </p>
                          {results!.templates.map((t) => (
                            <Link
                              key={t.id}
                              href="/admin?tab=templates"
                              onClick={() => setSearchOpen(false)}
                              className="flex items-center justify-between rounded-lg px-2.5 py-2 hover:bg-slate-50"
                            >
                              <span className="truncate font-medium text-slate-900">{t.name}</span>
                              <span className="text-slate-500">{t.category_tag}</span>
                            </Link>
                          ))}
                        </div>
                      )}

                      {results!.abuseReports.length > 0 && (
                        <div>
                          <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Abuse Reports
                          </p>
                          {results!.abuseReports.map((a) => (
                            <Link
                              key={a.id}
                              href="/admin?tab=abuse"
                              onClick={() => setSearchOpen(false)}
                              className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 hover:bg-slate-50"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-medium text-slate-900">
                                  {a.restaurant_name}
                                </p>
                                <p className="truncate text-slate-500">{a.reason}</p>
                              </div>
                              <AdminStatusBadge status={a.status} />
                            </Link>
                          ))}
                        </div>
                      )}

                      {results!.auditLogs.length > 0 && (
                        <div>
                          <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Audit Logs
                          </p>
                          {results!.auditLogs.map((l) => (
                            <Link
                              key={l.id}
                              href="/admin?tab=audit"
                              onClick={() => setSearchOpen(false)}
                              className="flex items-center justify-between rounded-lg px-2.5 py-2 hover:bg-slate-50"
                            >
                              <span className="truncate font-medium text-slate-900">{l.action}</span>
                              <span className="truncate text-slate-500">
                                {l.actor_email || l.target_type}
                              </span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right Actions */}
            <div className="flex items-center gap-2">
              {/* Notifications */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((o) => !o);
                    setProfileOpen(false);
                  }}
                  aria-label="Notifications"
                  className="relative rounded-xl p-2 text-slate-600 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <Bell className="h-5 w-5" />
                  {totalAlerts > 0 && (
                    <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                      {totalAlerts > 99 ? "99+" : totalAlerts}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 top-full z-40 mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Action Required
                    </p>
                    <div className="space-y-1.5">
                      <Link
                        href="/admin?tab=restaurants"
                        onClick={() => setNotifOpen(false)}
                        className="flex items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-slate-50"
                      >
                        <span className="text-slate-700">Pending restaurants</span>
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                          {notifications.pendingCount}
                        </span>
                      </Link>
                      <Link
                        href="/admin/reports"
                        onClick={() => setNotifOpen(false)}
                        className="flex items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-slate-50"
                      >
                        <span className="text-slate-700">Open owner reports</span>
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-800">
                          {openReports.length}
                        </span>
                      </Link>
                    </div>

                    {openReports.length > 0 && (
                      <div className="mt-2.5 border-t border-slate-100 pt-2.5">
                        <div className="mb-1.5 flex items-center justify-between">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                            Recent Reports from Owners
                          </p>
                          <Link
                            href="/admin/reports"
                            onClick={() => setNotifOpen(false)}
                            className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-700"
                          >
                            View all →
                          </Link>
                        </div>
                        <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                          {openReports.slice(0, 10).map((rep) => (
                            <div
                              key={rep.id}
                              className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 text-xs"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="font-semibold text-slate-900">
                                  {rep.restaurant_name}
                                </p>
                              </div>
                              <p className="mt-0.5 font-medium text-slate-700">
                                {rep.reason}
                              </p>
                              {rep.details && (
                                <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">
                                  {rep.details}
                                </p>
                              )}
                              <div className="mt-2 flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const res = await fetch("/api/admin/abuse-reports", {
                                      method: "PATCH",
                                      headers: { "Content-Type": "application/json" },
                                      body: JSON.stringify({
                                        reportId: rep.id,
                                        action: "resolve",
                                      }),
                                    });
                                    if (res.ok) {
                                      setOpenReports((prev) =>
                                        prev.filter((item) => item.id !== rep.id)
                                      );
                                      setNotifications((prev) => ({
                                        ...prev,
                                        openAbuseReports: Math.max(
                                          0,
                                          prev.openAbuseReports - 1
                                        ),
                                      }));
                                    }
                                  }}
                                  className="rounded-md bg-emerald-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-emerald-700"
                                >
                                  Resolve
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const res = await fetch("/api/admin/abuse-reports", {
                                      method: "PATCH",
                                      headers: { "Content-Type": "application/json" },
                                      body: JSON.stringify({
                                        reportId: rep.id,
                                        action: "dismiss",
                                      }),
                                    });
                                    if (res.ok) {
                                      setOpenReports((prev) =>
                                        prev.filter((item) => item.id !== rep.id)
                                      );
                                      setNotifications((prev) => ({
                                        ...prev,
                                        openAbuseReports: Math.max(
                                          0,
                                          prev.openAbuseReports - 1
                                        ),
                                      }));
                                    }
                                  }}
                                  className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-600 hover:bg-slate-100"
                                >
                                  Dismiss
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Admin Profile Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((o) => !o);
                    setNotifOpen(false);
                  }}
                  aria-label="Admin profile menu"
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-left transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
                    <UserIcon className="h-4 w-4" />
                  </span>
                  <div className="hidden min-w-0 sm:block">
                    <p className="max-w-[120px] truncate text-xs font-semibold text-slate-900">
                      {adminUser?.name || "Admin"}
                    </p>
                    <p className="max-w-[120px] truncate text-[10px] text-slate-500">
                      Administrator
                    </p>
                  </div>
                </button>

                {profileOpen && (
                  <div className="absolute right-0 top-full z-40 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                    <div className="border-b border-slate-100 px-3 py-2">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {adminUser?.name || "Admin"}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {adminUser?.email || "admin@menupulse.app"}
                      </p>
                    </div>
                    <div className="mt-1 space-y-0.5">
                      <Link
                        href="/"
                        target="_blank"
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <ExternalLink className="h-4 w-4 text-slate-400" />
                        View Public Site
                      </Link>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50 focus:outline-none focus:ring-2 focus:ring-rose-500"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Main Content Canvas */}
          <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </main>
        </div>
      </div>
    </ToastProvider>
  );
}
