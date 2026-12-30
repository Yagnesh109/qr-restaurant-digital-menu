"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  LayoutDashboard,
  Store,
  PlusCircle,
  Building2,
  BookOpen,
  FolderKanban,
  UtensilsCrossed,
  FileSpreadsheet,
  Languages,
  Palette,
  QrCode,
  Grid2x2,
  Download,
  Flame,
  History,
  BarChart3,
  ScanLine,
  TrendingUp,
  Paintbrush,
  Image as ImageIcon,
  CreditCard,
  Bell,
  Settings,
  HelpCircle,
  UserCircle,
  LogOut,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronDown,
  ChevronRight,
  Check,
  AlertTriangle,
  Flag,
} from "lucide-react";
import { useOwner } from "@/components/owner/OwnerContext";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  matchExact?: boolean;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "OVERVIEW",
    items: [
      {
        label: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
        matchExact: true,
      },
    ],
  },
  {
    title: "MY BUSINESS",
    items: [
      { label: "My Restaurants", href: "/dashboard/restaurants", icon: Store },
      { label: "Add Restaurant", href: "/dashboard/onboarding", icon: PlusCircle },
      {
        label: "Restaurant Profile",
        href: "/dashboard/restaurant-profile",
        icon: Building2,
      },
    ],
  },
  {
    title: "MENU MANAGEMENT",
    items: [
      { label: "All Menus", href: "/dashboard/menus", icon: BookOpen },
      { label: "Categories", href: "/dashboard/categories", icon: FolderKanban },
      { label: "Menu Items", href: "/dashboard/items", icon: UtensilsCrossed },
      {
        label: "Menu Import",
        href: "/dashboard/import",
        icon: FileSpreadsheet,
      },
      { label: "Translations", href: "/dashboard/translations", icon: Languages },
      { label: "Menu Themes", href: "/dashboard/themes", icon: Palette },
    ],
  },
  {
    title: "QR & TABLE MANAGEMENT",
    items: [
      { label: "QR Codes", href: "/dashboard/qr-codes", icon: QrCode },
      { label: "Manage Tables", href: "/dashboard/tables", icon: Grid2x2 },
      { label: "Bulk QR Download", href: "/dashboard/qr-bulk", icon: Download },
    ],
  },
  {
    title: "ORDER MANAGEMENT",
    items: [
      { label: "Live Orders", href: "/dashboard/orders", icon: Flame },
      { label: "Order History", href: "/dashboard/order-history", icon: History },
    ],
  },
  {
    title: "ANALYTICS",
    items: [
      {
        label: "Restaurant Analytics",
        href: "/dashboard/analytics",
        icon: BarChart3,
      },
      {
        label: "QR Scan Analytics",
        href: "/dashboard/qr-analytics",
        icon: ScanLine,
      },
      {
        label: "Popular Items",
        href: "/dashboard/popular-items",
        icon: TrendingUp,
      },
    ],
  },
  {
    title: "CUSTOMIZATION",
    items: [
      {
        label: "Menu Appearance",
        href: "/dashboard/appearance",
        icon: Paintbrush,
      },
      {
        label: "Restaurant Branding",
        href: "/dashboard/branding",
        icon: ImageIcon,
      },
    ],
  },
  {
    title: "ACCOUNT",
    items: [
      {
        label: "Subscription & Plan",
        href: "/dashboard/subscription",
        icon: CreditCard,
      },
      { label: "Notifications", href: "/dashboard/notifications", icon: Bell },
      { label: "Account Settings", href: "/dashboard/settings", icon: Settings },
      { label: "Help & Support", href: "/dashboard/help", icon: HelpCircle },
      { label: "Report to Admin", href: "/dashboard/report-admin", icon: Flag },
      { label: "Profile", href: "/dashboard/account", icon: UserCircle },
    ],
  },
];

const STATUS_DOT: Record<string, string> = {
  approved: "bg-emerald-500",
  pending: "bg-amber-500",
  changes_required: "bg-orange-500",
  rejected: "bg-red-500",
  suspended: "bg-red-500",
};

export function OwnerShell({
  children,
  breadcrumb,
}: {
  children: React.ReactNode;
  breadcrumb?: Array<{ label: string; href?: string }>;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    restaurants,
    selectedRestaurant,
    selectedRestaurantId,
    setSelectedRestaurantId,
    unreadNotifications,
  } = useOwner();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [restaurantMenuOpen, setRestaurantMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const restMenuRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (restMenuRef.current && !restMenuRef.current.contains(e.target as Node)) {
        setRestaurantMenuOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const handleSignOut = async () => {
    await fetch("/api/auth/logout?portal=owner", { method: "POST" });
    router.push("/auth/login");
  };

  const isActive = (item: NavItem) => {
    if (item.matchExact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const activeItemLabel = (() => {
    for (const g of NAV_GROUPS) {
      for (const item of g.items) {
        if (isActive(item)) return item.label;
      }
    }
    return "Workspace";
  })();

  const crumbs = breadcrumb || [
    { label: "Owner Panel", href: "/dashboard" },
    ...(pathname !== "/dashboard" ? [{ label: activeItemLabel }] : []),
  ];

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col">
      {/* Brand header */}
      <div
        className={`flex h-16 shrink-0 items-center border-b border-stone-200 px-4 ${
          collapsed && !isMobile ? "justify-center" : "justify-between"
        }`}
      >
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 overflow-hidden"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-sm font-black text-white shadow-sm">
            M
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold tracking-tight text-stone-900">
                MenuPulse
              </p>
              <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                Owner Panel
              </p>
            </div>
          )}
        </Link>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          !collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="hidden rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 lg:inline-flex"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {/* Expand button when collapsed */}
      {collapsed && !isMobile && (
        <div className="hidden justify-center border-b border-stone-100 py-2 lg:flex">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Navigation groups */}
      <nav
        aria-label="Owner Panel Navigation"
        className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
      >
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            {(!collapsed || isMobile) && (
              <p className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-wider text-stone-400">
                {group.title}
              </p>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(item);
                const Icon = item.icon;
                const isNotif = item.href === "/dashboard/notifications";
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      title={collapsed && !isMobile ? item.label : undefined}
                      className={`group flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                        active
                          ? "bg-brand-50 font-bold text-brand-700"
                          : "font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-900"
                      } ${collapsed && !isMobile ? "justify-center" : ""}`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active
                            ? "text-brand-600"
                            : "text-stone-400 group-hover:text-stone-700"
                        }`}
                      />
                      {(!collapsed || isMobile) && (
                        <>
                          <span className="flex-1 truncate">{item.label}</span>
                          {isNotif && unreadNotifications > 0 && (
                            <span className="rounded-full bg-brand-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                              {unreadNotifications > 99 ? "99+" : unreadNotifications}
                            </span>
                          )}
                        </>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer quick action */}
      <div className="shrink-0 border-t border-stone-200 p-3">
        <button
          type="button"
          onClick={handleSignOut}
          title={collapsed && !isMobile ? "Sign Out" : undefined}
          className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium text-stone-600 transition hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
            collapsed && !isMobile ? "justify-center" : ""
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {(!collapsed || isMobile) && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-stone-50 text-stone-900">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-stone-200 bg-white transition-all duration-200 lg:sticky lg:top-0 lg:block lg:h-screen ${
          collapsed ? "w-[72px]" : "w-64"
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-2xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-stone-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex rounded-xl border border-stone-200 p-2 text-stone-600 hover:bg-stone-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Breadcrumbs */}
            <nav
              aria-label="Breadcrumb"
              className="hidden min-w-0 items-center gap-1.5 text-xs text-stone-500 sm:flex"
            >
              {crumbs.map((c, idx) => (
                <span key={`${c.label}-${idx}`} className="flex items-center gap-1.5 truncate">
                  {idx > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-stone-300" />}
                  {c.href ? (
                    <Link href={c.href} className="hover:text-stone-900">
                      {c.label}
                    </Link>
                  ) : (
                    <span className="truncate font-semibold text-stone-900">
                      {c.label}
                    </span>
                  )}
                </span>
              ))}
            </nav>
          </div>

          {/* Right Controls: Restaurant Context Selector + Notifications + Profile Menu */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {/* Selected-Restaurant Context Selector */}
            <div ref={restMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setRestaurantMenuOpen((v) => !v)}
                className="flex max-w-[190px] items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-800 transition hover:border-stone-300 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 sm:max-w-[240px]"
                aria-haspopup="listbox"
                aria-expanded={restaurantMenuOpen}
              >
                {selectedRestaurant ? (
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      STATUS_DOT[selectedRestaurant.status] || "bg-stone-400"
                    }`}
                  />
                ) : (
                  <Store className="h-3.5 w-3.5 shrink-0 text-brand-600" />
                )}
                <span className="truncate">
                  {selectedRestaurant
                    ? selectedRestaurant.name
                    : restaurants.length > 0
                      ? "All Restaurants"
                      : "No Restaurants"}
                </span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-stone-400" />
              </button>

              {restaurantMenuOpen && (
                <div
                  role="listbox"
                  className="absolute right-0 mt-2 w-72 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xl"
                >
                  <div className="border-b border-stone-100 px-3.5 py-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                      Switch Restaurant Context
                    </p>
                  </div>
                  <div className="max-h-72 overflow-y-auto p-1.5">
                    {restaurants.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRestaurantId(null);
                          setRestaurantMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition ${
                          !selectedRestaurantId
                            ? "bg-brand-50 font-bold text-brand-700"
                            : "text-stone-700 hover:bg-stone-100"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <Store className="h-3.5 w-3.5" />
                          All Restaurants ({restaurants.length})
                        </span>
                        {!selectedRestaurantId && <Check className="h-3.5 w-3.5" />}
                      </button>
                    )}

                    {restaurants.length === 0 ? (
                      <p className="px-3 py-3 text-xs text-stone-500">
                        You have not added any restaurants yet.
                      </p>
                    ) : (
                      restaurants.map((r) => {
                        const active = selectedRestaurantId === r.id;
                        return (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => {
                              setSelectedRestaurantId(r.id);
                              setRestaurantMenuOpen(false);
                            }}
                            className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition ${
                              active
                                ? "bg-brand-50 font-bold text-brand-700"
                                : "text-stone-700 hover:bg-stone-100"
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                className={`h-2 w-2 shrink-0 rounded-full ${
                                  STATUS_DOT[r.status] || "bg-stone-400"
                                }`}
                              />
                              <div className="min-w-0">
                                <p className="truncate font-semibold">{r.name}</p>
                                <p className="truncate text-[10px] capitalize text-stone-400">
                                  {r.status.replace("_", " ")}
                                </p>
                              </div>
                            </div>
                            {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                          </button>
                        );
                      })
                    )}
                  </div>
                  <div className="border-t border-stone-100 p-1.5">
                    <Link
                      href="/dashboard/onboarding"
                      onClick={() => setRestaurantMenuOpen(false)}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-brand-700 hover:bg-brand-50"
                    >
                      <PlusCircle className="h-3.5 w-3.5" /> Add Restaurant
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Notifications Bell */}
            <Link
              href="/dashboard/notifications"
              aria-label="Notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-600 transition hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">
                  {unreadNotifications > 9 ? "9+" : unreadNotifications}
                </span>
              )}
            </Link>

            {/* Profile Menu */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-2 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-stone-900 text-[11px] font-bold text-white">
                  {(user?.name || "O").slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden max-w-[110px] truncate md:inline">
                  {user?.name || "Owner"}
                </span>
                <ChevronDown className="hidden h-3.5 w-3.5 text-stone-400 md:inline" />
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xl"
                >
                  <div className="border-b border-stone-100 px-4 py-3">
                    <p className="truncate text-xs font-bold text-stone-900">
                      {user?.name}
                    </p>
                    <p className="truncate text-[11px] text-stone-500">
                      {user?.email}
                    </p>
                  </div>
                  <div className="p-1.5">
                    <Link
                      href="/dashboard/account"
                      role="menuitem"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100"
                    >
                      <UserCircle className="h-4 w-4 text-stone-400" /> Profile
                    </Link>
                    <Link
                      href="/dashboard/settings"
                      role="menuitem"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100"
                    >
                      <Settings className="h-4 w-4 text-stone-400" /> Account Settings
                    </Link>
                    <Link
                      href="/dashboard/subscription"
                      role="menuitem"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100"
                    >
                      <CreditCard className="h-4 w-4 text-stone-400" /> Subscription & Plan
                    </Link>
                    <Link
                      href="/dashboard/help"
                      role="menuitem"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100"
                    >
                      <HelpCircle className="h-4 w-4 text-stone-400" /> Help & Support
                    </Link>
                  </div>
                  <div className="border-t border-stone-100 p-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleSignOut}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50"
                    >
                      <LogOut className="h-4 w-4" /> Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Unverified Banner */}
        {user && !user.verified && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  Your account is not verified yet. Verify your OTP before submitting a
                  restaurant for approval.
                </span>
              </div>
              <Link
                href="/auth/verify"
                className="rounded-lg bg-amber-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-amber-700"
              >
                Verify OTP
              </Link>
            </div>
          </div>
        )}

        {/* Page Body */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
