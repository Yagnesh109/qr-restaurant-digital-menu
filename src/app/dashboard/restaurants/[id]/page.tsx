"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Plus,
  QrCode,
  BarChart3,
  Settings,
  Utensils,
  Download,
  ExternalLink,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Trash2,
  Upload,
  Lock,
  FileSpreadsheet,
  X,
} from "lucide-react";
import { DashboardHeader } from "@/components/DashboardHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { SUPPORTED_CURRENCIES } from "@/lib/currency";
import { menuUrl } from "@/lib/url-mask";
import type {
  MenuRecord,
  QRCodeRecord,
  RestaurantRecord,
  TemplateRecord,
  ThemeSettings,
} from "@/types/menu";

interface StatusHistoryRow {
  id: string;
  from_status: string | null;
  to_status: string;
  reason: string | null;
  created_at: string;
}

interface NotificationRow {
  id: string;
  channel: string;
  subject: string;
  body: string;
  created_at: string;
}

interface AnalyticsData {
  days: number;
  totalScans: number;
  scansByDay: Array<{ day: string; count: number }>;
  scansByDevice: Array<{ device: string; count: number }>;
  scansByTable: Array<{ label: string; count: number }>;
  peakHours: Array<{ hour: string; count: number }>;
}

export default function RestaurantDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const restaurantId = params.id;

  const [restaurant, setRestaurant] = useState<RestaurantRecord | null>(null);
  const [menus, setMenus] = useState<MenuRecord[]>([]);
  const [history, setHistory] = useState<StatusHistoryRow[]>([]);
  const [qrCodes, setQrCodes] = useState<QRCodeRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [templates, setTemplates] = useState<
    Array<TemplateRecord & { settings: ThemeSettings }>
  >([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [analyticsDays, setAnalyticsDays] = useState(30);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  const [tab, setTab] = useState<"menus" | "qr" | "analytics" | "profile">("menus");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Create menu modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [newMenuName, setNewMenuName] = useState("");
  const [createMode, setCreateMode] = useState<"manual" | "csv">("manual");
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [archiveModalOpen, setArchiveModalOpen] = useState(false);
  const [deleteMenuTarget, setDeleteMenuTarget] = useState<MenuRecord | null>(
    null
  );
  const [deleteQrTarget, setDeleteQrTarget] = useState<QRCodeRecord | null>(
    null
  );
  const [deletingMenu, setDeletingMenu] = useState(false);

  // QR generator state
  const [qrMenuId, setQrMenuId] = useState("");
  const [tableInput, setTableInput] = useState("");
  const [useShortCode, setUseShortCode] = useState(false);
  const [generatingQr, setGeneratingQr] = useState(false);

  // Profile edit state
  const [editName, setEditName] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editCurrency, setEditCurrency] = useState("INR");
  const [editLogo, setEditLogo] = useState<string | null>(null);
  const [logoUploading, setLogoUploading] = useState(false);

  const loadData = useCallback(async () => {
    const res = await fetch(`/api/restaurants/${restaurantId}`);
    if (res.status === 401) {
      router.push("/auth/login");
      return;
    }
    if (!res.ok) {
      setError("Restaurant not found or access denied.");
      setLoading(false);
      return;
    }
    const data = await res.json();
    setRestaurant(data.restaurant);
    setMenus(data.menus || []);
    setHistory(data.history || []);
    setQrCodes(data.qrCodes || []);
    setNotifications(data.notifications || []);

    setEditName(data.restaurant.name);
    setEditAddress(data.restaurant.address);
    setEditPhone(data.restaurant.contact_phone);
    setEditEmail(data.restaurant.contact_email);
    setEditCurrency(data.restaurant.currency);
    setEditLogo(data.restaurant.logo_url);

    const published = (data.menus || []).find(
      (m: MenuRecord) => m.status === "published"
    );
    if (published) setQrMenuId(published.id);

    setLoading(false);
  }, [restaurantId, router]);

  useEffect(() => {
    fetch("/api/templates")
      .then((r) => (r.ok ? r.json() : null))
      .then((tplData) => {
        if (tplData?.templates) setTemplates(tplData.templates);
      })
      .catch(() => {});
  }, []);

  const loadAnalytics = useCallback(
    async (days: number) => {
      setAnalyticsLoading(true);
      try {
        const res = await fetch(
          `/api/restaurants/${restaurantId}/analytics?days=${days}`
        );
        if (res.ok) {
          setAnalytics(await res.json());
        }
      } finally {
        setAnalyticsLoading(false);
      }
    },
    [restaurantId]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (tab === "analytics" && restaurant?.status === "approved") {
      loadAnalytics(analyticsDays);
    }
  }, [tab, analyticsDays, restaurant?.status, loadAnalytics]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const handleCreateMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTemplateId) {
      setError("Please select a template first.");
      return;
    }
    if (!newMenuName.trim()) {
      setError("Please enter a menu name.");
      return;
    }
    setError(null);
    const res = await fetch(`/api/restaurants/${restaurantId}/menus`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newMenuName.trim(),
        mode: createMode,
        templateId: selectedTemplateId,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not create menu.");
      return;
    }
    setCreateOpen(false);
    setNewMenuName("");
    setSelectedTemplateId("");
    router.push(
      menuUrl(data.menu.id, createMode === "csv" ? "?tab=import" : undefined)
    );
  };

  const handleGenerateQr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qrMenuId) return;
    setGeneratingQr(true);
    setError(null);
    const labels = tableInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      const res = await fetch(`/api/menus/${qrMenuId}/qr`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableLabels: labels.length > 0 ? labels : undefined,
          useShortCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to generate QR.");
      } else {
        notify(`Generated ${data.qrCodes.length} QR code(s)!`);
        setTableInput("");
        await loadData();
      }
    } finally {
      setGeneratingQr(false);
    }
  };

  const handleProfileSave = async (
    e: React.FormEvent,
    andResubmit = false
  ) => {
    e.preventDefault();
    setError(null);
    const res = await fetch(`/api/restaurants/${restaurantId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: editName,
        address: editAddress,
        contact_phone: editPhone,
        contact_email: editEmail,
        currency: editCurrency,
        logo_url: editLogo,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to save profile.");
      return;
    }

    if (andResubmit) {
      const subRes = await fetch(`/api/restaurants/${restaurantId}/submit`, {
        method: "POST",
      });
      const subData = await subRes.json();
      if (!subRes.ok) {
        setError(subData.error || "Resubmission failed.");
        return;
      }
      notify("Profile updated and resubmitted for admin review.");
    } else {
      notify("Restaurant profile saved.");
    }
    await loadData();
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoUploading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = await res.json();
      if (res.ok) {
        setEditLogo(data.url);
        notify("Logo uploaded. Click Save Changes to apply.");
      } else {
        setError(data.error || "Upload failed.");
      }
    } finally {
      setLogoUploading(false);
      e.target.value = "";
    }
  };

  const handleSoftDelete = async () => {
    const res = await fetch(`/api/restaurants/${restaurantId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setArchiveModalOpen(false);
      router.push("/dashboard");
    }
  };

  const handleDeleteMenu = async () => {
    if (!deleteMenuTarget) return;
    setDeletingMenu(true);
    setError(null);
    try {
      const res = await fetch(`/api/menus/${deleteMenuTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to delete menu.");
      } else {
        setDeleteMenuTarget(null);
        notify("Menu deleted.");
        await loadData();
      }
    } finally {
      setDeletingMenu(false);
    }
  };

  const handleDeleteQr = async () => {
    if (!deleteQrTarget) return;
    const res = await fetch(`/api/qr/${deleteQrTarget.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setDeleteQrTarget(null);
      notify("QR code permanently deleted.");
      await loadData();
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Failed to delete QR code.");
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-50 text-sm text-stone-500">
        Loading restaurant workspace...
      </div>
    );
  }

  if (!restaurant) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-stone-50 p-6">
        <p className="text-sm font-bold text-red-600">{error || "Not found."}</p>
        <Link href="/dashboard" className="mt-4 text-sm font-bold underline">
          Return to Dashboard
        </Link>
      </div>
    );
  }

  if (
    restaurant.subscription_active === 0 ||
    restaurant.subscription_active === false
  ) {
    return (
      <div className="min-h-screen bg-stone-50">
        <DashboardHeader title="MenuPulse Owner" />
        <main className="mx-auto max-w-xl px-4 py-16 text-center">
          <div className="rounded-3xl border border-red-200 bg-white p-8 shadow-sm">
            <h1 className="text-xl font-extrabold text-stone-900">
              {restaurant.name}
            </h1>
            <p className="mt-2 text-sm font-semibold text-red-700">
              Subscription Disabled
            </p>
            <p className="mt-2 text-xs text-stone-600">
              Access to this restaurant&apos;s menus, QR codes, and live orders
              has been disabled by the administrator. Please contact support or
              your administrator to reactivate your subscription.
            </p>
            <Link
              href="/dashboard"
              className="mt-6 inline-flex items-center justify-center rounded-xl bg-stone-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-stone-800"
            >
              Return to Dashboard
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const publishedMenus = menus.filter((m) => m.status === "published");
  const isApproved = restaurant.status === "approved";

  const workspaceTabs = [
    { id: "menus", label: "Menus", icon: Utensils },
    { id: "qr", label: "QR codes & print", icon: QrCode },
    { id: "analytics", label: "Scan analytics", icon: BarChart3 },
    { id: "profile", label: "Profile & settings", icon: Settings },
  ] as const;
  const activeTabIndex = Math.max(
    0,
    workspaceTabs.findIndex((item) => item.id === tab)
  );

  return (
    <div className="min-h-screen bg-stone-50">
      <DashboardHeader title="MenuPulse Owner" />

      <main className="w-full px-4 py-8 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs text-stone-500">
          <Link href="/dashboard" className="hover:text-stone-900">
            All restaurants
          </Link>
          <span>/</span>
          <span className="font-semibold text-stone-900">{restaurant.name}</span>
        </nav>

        {/* Restaurant Header */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-4">
            {restaurant.logo_url ? (
              <img
                src={restaurant.logo_url}
                alt={restaurant.name}
                className="h-14 w-14 rounded-2xl border border-stone-200 object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-lg font-extrabold text-white">
                {restaurant.name.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-extrabold text-stone-900">
                  {restaurant.name}
                </h1>
                <StatusBadge status={restaurant.status} />
              </div>
              <p className="mt-1 text-xs text-stone-500">
                Menu link{" "}
                <span className="font-mono font-semibold text-stone-700">
                  /m/{restaurant.slug}
                </span>{" "}
                &nbsp; Short code{" "}
                <span className="font-mono font-semibold text-stone-700">
                  /q/{restaurant.short_code}
                </span>{" "}
                &nbsp; Currency{" "}
                <span className="font-semibold text-stone-700">
                  {restaurant.currency}
                </span>
              </p>
            </div>
          </div>

          {isApproved && publishedMenus.length > 0 && (
            <Link
              href={`/m/${restaurant.slug}`}
              target="_blank"
              className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-bold text-stone-800 hover:bg-stone-50"
            >
              View live menu <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        {toast && (
          <div className="fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-3 rounded-2xl border border-emerald-200 bg-white px-4 py-3 text-xs font-bold text-stone-900 shadow-2xl">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{toast}</span>
          </div>
        )}
        {error && (
          <div className="fixed bottom-5 left-5 z-50 flex max-w-sm items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700 shadow-xl">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Application Status Gate when NOT approved (BR-1, BR-2, FR-RP-04, FR-RP-05) */}
        {!isApproved ? (
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-2.5">
                  {restaurant.status === "pending" ? (
                    <Clock className="h-6 w-6 text-amber-500" />
                  ) : (
                    <AlertTriangle className="h-6 w-6 text-orange-600" />
                  )}
                  <h2 className="text-lg font-extrabold">
                    Application Status: {restaurant.status.replace("_", " ").toUpperCase()}
                  </h2>
                </div>

                {restaurant.status === "pending" && (
                  <p className="mt-2 text-sm text-stone-600">
                    Your restaurant application is in the admin review queue. Menu
                    building, publishing, and QR generation unlock automatically as
                    soon as an admin approves your profile.
                  </p>
                )}

                {restaurant.status === "changes_required" && (
                  <div className="mt-3 rounded-2xl border border-orange-200 bg-orange-50 p-4 text-sm text-orange-950">
                    <p className="font-bold">Admin Review Notes:</p>
                    <p className="mt-1">
                      {restaurant.review_notes ||
                        "Please review and update your profile details."}
                    </p>
                  </div>
                )}

                {(restaurant.status === "rejected" ||
                  restaurant.status === "suspended") && (
                  <div className="mt-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                    <p className="font-bold">Reason:</p>
                    <p className="mt-1">
                      {restaurant.review_notes ||
                        "Account is currently restricted by platform administration."}
                    </p>
                  </div>
                )}

                {/* Profile Editor / Resubmission Form */}
                {(restaurant.status === "pending" ||
                  restaurant.status === "changes_required") && (
                  <form
                    onSubmit={(e) =>
                      handleProfileSave(
                        e,
                        restaurant.status === "changes_required"
                      )
                    }
                    className="mt-6 space-y-4 border-t border-stone-100 pt-5"
                  >
                    <h3 className="text-sm font-bold text-stone-800">
                      Update Profile Details
                    </h3>
                    <div>
                      <label className="block text-xs font-semibold text-stone-600">
                        Restaurant Name
                      </label>
                      <input
                        required
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-600">
                        Address
                      </label>
                      <textarea
                        required
                        rows={2}
                        value={editAddress}
                        onChange={(e) => setEditAddress(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-stone-600">
                          Contact Phone
                        </label>
                        <input
                          required
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-600">
                          Contact Email
                        </label>
                        <input
                          required
                          type="email"
                          value={editEmail}
                          onChange={(e) => setEditEmail(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-700"
                    >
                      {restaurant.status === "changes_required"
                        ? "Save Changes & Resubmit for Approval"
                        : "Save Profile Updates"}
                    </button>
                  </form>
                )}
              </div>
            </div>

            {/* Status History Timeline */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
                <h3 className="text-base font-extrabold">Submission History</h3>
                <div className="mt-4 space-y-4">
                  {history.map((h) => (
                    <div
                      key={h.id}
                      className="border-l-2 border-brand-500 pl-3.5 text-xs"
                    >
                      <p className="font-bold text-stone-900">
                        {h.to_status.replace("_", " ").toUpperCase()}
                      </p>
                      {h.reason && (
                        <p className="mt-0.5 text-stone-600">{h.reason}</p>
                      )}
                      <p className="mt-1 text-[11px] text-stone-400">
                        {new Date(h.created_at).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Approved Active Restaurant Workspace (Sliding Tabs + Content) */
          <div className="mt-6">
            {/* Horizontal Tabs Slider */}
            <div className="overflow-x-auto pb-1">
              <div className="relative grid min-w-[560px] grid-cols-4 rounded-2xl border border-stone-200 bg-stone-100/90 p-1.5">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-1.5 left-1.5 rounded-xl bg-stone-900 shadow-sm transition-transform duration-300 ease-out"
                  style={{
                    width: "calc((100% - 0.75rem) / 4)",
                    transform: `translateX(${activeTabIndex * 100}%)`,
                  }}
                />
                {workspaceTabs.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`relative z-10 flex items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm transition-colors duration-200 ${
                      tab === item.id
                        ? "font-semibold text-white"
                        : "font-medium text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    <item.icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Tab Content Area */}
            <div className="mt-6">
            {/* MENUS TAB */}
            {tab === "menus" && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-extrabold text-stone-900">
                      Menus
                    </h2>
                    <p className="text-xs text-stone-500">
                      Changes stay in draft until you publish.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateMode("manual");
                      setSelectedTemplateId("");
                      setNewMenuName("");
                      setError(null);
                      setCreateOpen(true);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700"
                  >
                    <Plus className="h-4 w-4" /> Create menu
                  </button>
                </div>

                {createOpen && (
                  <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
                    onClick={() => setCreateOpen(false)}
                  >
                    <form
                      onSubmit={handleCreateMenu}
                      onClick={(e) => e.stopPropagation()}
                      className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl sm:p-7"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-lg font-extrabold text-stone-900">
                            Create New Menu
                          </h3>
                          <p className="mt-0.5 text-xs text-stone-500">
                            Choose how you want to add items, pick a template design, then name your menu.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setCreateOpen(false)}
                          aria-label="Close modal"
                          className="rounded-xl p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                        >
                          <X className="h-5 w-5" />
                        </button>
                      </div>

                      {/* Step 1: Creation Method (Manual or CSV/Excel) */}
                      <div className="mt-5">
                        <label className="block text-xs font-bold text-stone-700">
                          1. Creation Method *
                        </label>
                        <div className="mt-2 grid grid-cols-2 gap-3">
                          {(
                            [
                              {
                                id: "manual",
                                label: "Manual Entry",
                                desc: "Add categories & dishes directly in the builder",
                                icon: Utensils,
                              },
                              {
                                id: "csv",
                                label: "CSV / Excel Import",
                                desc: "Upload a spreadsheet of items in bulk",
                                icon: FileSpreadsheet,
                              },
                            ] as const
                          ).map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => setCreateMode(m.id)}
                              className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition ${
                                createMode === m.id
                                  ? "border-brand-600 bg-brand-50/70 text-brand-900 ring-2 ring-brand-500/20"
                                  : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                              }`}
                            >
                              <div
                                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                                  createMode === m.id
                                    ? "bg-brand-600 text-white"
                                    : "bg-stone-100 text-stone-600"
                                }`}
                              >
                                <m.icon className="h-4 w-4" />
                              </div>
                              <div>
                                <p className="text-xs font-bold">{m.label}</p>
                                <p className="mt-0.5 text-[11px] opacity-75">
                                  {m.desc}
                                </p>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Step 2: Select Template Design */}
                      <div className="mt-5">
                        <label className="block text-xs font-bold text-stone-700">
                          2. Select Template Design *
                        </label>
                        <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
                          {templates.map((tpl) => {
                            const isSelected = selectedTemplateId === tpl.id;
                            return (
                              <button
                                key={tpl.id}
                                type="button"
                                onClick={() => setSelectedTemplateId(tpl.id)}
                                className={`rounded-2xl border p-3.5 text-left transition ${
                                  isSelected
                                    ? "border-brand-600 bg-brand-50/40 ring-2 ring-brand-500/25"
                                    : "border-stone-200 hover:border-stone-300"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-extrabold text-stone-900">
                                    {tpl.name}
                                  </span>
                                  <div className="flex items-center gap-1">
                                    <span
                                      className="h-3.5 w-3.5 rounded-full border border-black/10"
                                      style={{
                                        backgroundColor:
                                          tpl.settings.backgroundColor,
                                      }}
                                      title="Background"
                                    />
                                    <span
                                      className="h-3.5 w-3.5 rounded-full"
                                      style={{
                                        backgroundColor:
                                          tpl.settings.primaryColor,
                                      }}
                                      title="Primary"
                                    />
                                    <span
                                      className="h-3.5 w-3.5 rounded-full"
                                      style={{
                                        backgroundColor:
                                          tpl.settings.secondaryColor,
                                      }}
                                      title="Secondary"
                                    />
                                  </div>
                                </div>
                                <p className="mt-1 text-[11px] font-semibold text-brand-700">
                                  {tpl.category_tag} · {tpl.settings.mode} ·{" "}
                                  {tpl.settings.layout}
                                </p>
                                <p className="mt-1 line-clamp-2 text-[11px] text-stone-500">
                                  {tpl.description}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Step 3: Ask Menu Name ONLY after template is selected */}
                      {selectedTemplateId ? (
                        <div className="mt-5 rounded-2xl border border-stone-200 bg-stone-50 p-4">
                          <label className="block text-xs font-bold text-stone-800">
                            3. Menu Name *
                          </label>
                          <input
                            required
                            autoFocus
                            value={newMenuName}
                            onChange={(e) => setNewMenuName(e.target.value)}
                            placeholder="e.g. Lunch Special, Drinks Menu"
                            className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
                          />
                        </div>
                      ) : (
                        <p className="mt-5 rounded-xl border border-dashed border-stone-200 bg-stone-50 px-4 py-3 text-center text-xs text-stone-500">
                          Select a template above to enter your menu name.
                        </p>
                      )}

                      <div className="mt-6 flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setCreateOpen(false)}
                          className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={!selectedTemplateId || !newMenuName.trim()}
                          className="rounded-xl bg-brand-600 px-5 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-50"
                        >
                          Create &amp; Open Builder
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                <div className="mt-5 space-y-3">
                  {menus.length === 0 ? (
                    <div className="rounded-3xl border-2 border-dashed border-stone-300 bg-white p-10 text-center">
                      <Utensils className="mx-auto h-8 w-8 text-stone-400" />
                      <p className="mt-2 font-bold">No menus created yet</p>
                      <p className="mt-1 text-xs text-stone-500">
                        Click &quot;Create menu&quot; to start from a template, add
                        items manually, or upload CSV/Excel.
                      </p>
                    </div>
                  ) : (
                    menus.map((m) => (
                      <div
                        key={m.id}
                        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-white px-5 py-4 shadow-sm"
                      >
                        <div>
                          <div className="flex items-center gap-2.5">
                            <h3 className="text-base font-extrabold text-stone-900">
                              {m.name}
                            </h3>
                            <StatusBadge status={m.status} />
                          </div>
                          <p className="mt-1 text-xs text-stone-500">
                            {m.language === "en"
                              ? "English"
                              : m.language.toUpperCase()}{" "}
                            ·{" "}
                            {m.published_at
                              ? `Published ${new Date(m.published_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`
                              : "Not published yet"}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          {m.status === "published" && (
                            <Link
                              href={`/m/${restaurant.slug}?menu=${m.id}`}
                              target="_blank"
                              className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
                            >
                              Preview
                            </Link>
                          )}
                          <Link
                            href={menuUrl(m.id)}
                            className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white hover:bg-stone-800"
                          >
                            Open builder
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDeleteMenuTarget(m)}
                            className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50"
                            title="Delete menu"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* QR CODES & PRINT TAB */}
            {tab === "qr" && (
              <div className="space-y-6">
                {publishedMenus.length === 0 ? (
                  <div className="rounded-3xl border border-amber-200 bg-amber-50 p-6">
                    <div className="flex items-center gap-2.5 text-amber-900">
                      <Lock className="h-5 w-5" />
                      <h2 className="text-base font-extrabold">
                        QR Generation Locked Until Menu Is Published (BR-3)
                      </h2>
                    </div>
                    <p className="mt-2 text-sm text-amber-800">
                      You have not published any menu yet. Open a menu in the builder
                      and click <strong>Publish Live</strong> first so diners scanning
                      your QR code see a live menu immediately.
                    </p>
                    <button
                      type="button"
                      onClick={() => setTab("menus")}
                      className="mt-4 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white"
                    >
                      Go to Menus →
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="grid gap-6 lg:grid-cols-12">
                      <form
                        onSubmit={handleGenerateQr}
                        className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm lg:col-span-7"
                      >
                        <h2 className="text-lg font-extrabold">
                          Generate Permanent & Per-Table QR Codes
                        </h2>
                        <p className="mt-1 text-xs text-stone-500">
                          QR links always point to our platform domain and never break
                          when you edit items or prices.
                        </p>

                        <div className="mt-4 space-y-4">
                          <div>
                            <label className="block text-xs font-bold text-stone-700">
                              Target Published Menu
                            </label>
                            <select
                              value={qrMenuId}
                              onChange={(e) => setQrMenuId(e.target.value)}
                              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                            >
                              {publishedMenus.map((pm) => (
                                <option key={pm.id} value={pm.id}>
                                  {pm.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-stone-700">
                              Optional Per-Table Labels (comma-separated, e.g. T1, T2, T3)
                            </label>
                            <input
                              value={tableInput}
                              onChange={(e) => setTableInput(e.target.value)}
                              placeholder="Leave blank for main restaurant QR, or enter T1, T2, T3"
                              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                            />
                          </div>

                          <label className="flex items-center gap-2 text-xs font-medium text-stone-700">
                            <input
                              type="checkbox"
                              checked={useShortCode}
                              onChange={(e) => setUseShortCode(e.target.checked)}
                            />
                            <span>
                              Use short code URL (<code>/q/{restaurant.short_code}</code>)
                              instead of slug (<code>/m/{restaurant.slug}</code>)
                            </span>
                          </label>

                          <button
                            type="submit"
                            disabled={generatingQr}
                            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-60"
                          >
                            <QrCode className="h-4 w-4" />
                            {generatingQr
                              ? "Generating..."
                              : tableInput.trim()
                                ? "Generate Table QR Codes"
                                : "Generate Main QR Code"}
                          </button>
                        </div>
                      </form>

                      {/* Print Guidance Card (FR-QR-06) */}
                      <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm lg:col-span-5">
                        <h3 className="text-base font-extrabold">
                          Print Quality Checklist (FR-QR-06)
                        </h3>
                        <ul className="mt-3 space-y-2 text-xs text-stone-600">
                          <li className="flex items-start gap-2">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                            <span>
                              Keep a clear <strong>quiet white margin</strong> around
                              every side of the QR code.
                            </span>
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                            <span>
                              Minimum physical print size:{" "}
                              <strong>2.5 × 2.5 cm</strong> (use 5 × 5 cm for table
                              tents).
                            </span>
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                            <span>
                              Always print <strong>dark on light</strong> (included in
                              1024px PNG, SVG, and PDFs).
                            </span>
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                            <span>
                              Test-scan one print with iOS & Android cameras before
                              bulk printing.
                            </span>
                          </li>
                        </ul>

                        {qrCodes.length > 0 && qrMenuId && (
                          <div className="mt-5 border-t border-stone-100 pt-4">
                            <p className="text-xs font-bold text-stone-700">
                              Bulk Download All Table QRs (FR-MM-05):
                            </p>
                            <div className="mt-2 flex flex-wrap gap-2">
                              <a
                                href={`/api/menus/${qrMenuId}/qr-bulk?format=zip`}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-bold text-white"
                              >
                                <Download className="h-3.5 w-3.5" /> ZIP (PNG+SVG)
                              </a>
                              <a
                                href={`/api/menus/${qrMenuId}/qr-bulk?format=pdf`}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 px-3.5 py-2 text-xs font-bold text-stone-800"
                              >
                                <Download className="h-3.5 w-3.5" /> Multi-Page PDF
                              </a>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Existing QR Codes List */}
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {qrCodes.map((qr) => (
                        <div
                          key={qr.id}
                          className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-extrabold text-brand-700">
                              {qr.table_label
                                ? `Table ${qr.table_label}`
                                : "Main Menu QR"}
                            </span>
                            <div className="flex items-center gap-2">
                              <Link
                                href={qr.url}
                                target="_blank"
                                className="text-xs font-semibold text-stone-500 hover:text-stone-900"
                              >
                                Test Link ↗
                              </Link>
                              <button
                                type="button"
                                onClick={() => setDeleteQrTarget(qr)}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2 py-1 text-xs font-bold text-red-600 hover:bg-red-50"
                                title="Delete QR code permanently"
                              >
                                <Trash2 className="h-3 w-3" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </div>
                          <p className="mt-2 truncate font-mono text-xs text-stone-600">
                            {typeof window !== "undefined"
                              ? `${window.location.origin}${qr.url}`
                              : qr.url}
                          </p>
                          <div className="mt-4 grid grid-cols-2 gap-2 text-xs font-bold">
                            <a
                              href={`/api/qr/${qr.id}/download?format=png`}
                              className="flex items-center justify-center gap-1 rounded-xl border border-stone-200 py-2 hover:bg-stone-50"
                            >
                              <Download className="h-3.5 w-3.5" /> PNG (1024px)
                            </a>
                            <a
                              href={`/api/qr/${qr.id}/download?format=svg`}
                              className="flex items-center justify-center gap-1 rounded-xl border border-stone-200 py-2 hover:bg-stone-50"
                            >
                              <Download className="h-3.5 w-3.5" /> SVG Vector
                            </a>
                            <a
                              href={`/api/qr/${qr.id}/download?format=pdf-a4`}
                              className="flex items-center justify-center gap-1 rounded-xl bg-stone-900 py-2 text-white hover:bg-stone-800"
                            >
                              <Download className="h-3.5 w-3.5" /> A4 Flyer PDF
                            </a>
                            <a
                              href={`/api/qr/${qr.id}/download?format=pdf-tent`}
                              className="flex items-center justify-center gap-1 rounded-xl bg-brand-600 py-2 text-white hover:bg-brand-700"
                            >
                              <Download className="h-3.5 w-3.5" /> Table Tent PDF
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* ANALYTICS TAB (FR-SA-01..04) */}
            {tab === "analytics" && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-extrabold">
                      Anonymous QR Scan Analytics
                    </h2>
                    <p className="text-xs text-stone-500">
                      Privacy-first counts only. No diner personal data is ever
                      collected.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={analyticsDays}
                      onChange={(e) => setAnalyticsDays(Number(e.target.value))}
                      className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold"
                    >
                      <option value={7}>Last 7 Days</option>
                      <option value={30}>Last 30 Days</option>
                      <option value={90}>Last 90 Days</option>
                    </select>
                    <a
                      href={`/api/restaurants/${restaurantId}/analytics?days=${analyticsDays}&format=csv`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-bold text-white"
                    >
                      <Download className="h-3.5 w-3.5" /> Export CSV
                    </a>
                  </div>
                </div>

                {analyticsLoading || !analytics ? (
                  <div
                    className="grid gap-5 md:grid-cols-3"
                    aria-label="Loading scan analytics"
                  >
                    <div className="rounded-2xl border border-stone-200 bg-white p-5">
                      <div className="h-3.5 w-36 animate-pulse rounded bg-stone-200" />
                      <div className="mt-3 h-8 w-16 animate-pulse rounded bg-stone-200" />
                    </div>

                    <div className="rounded-2xl border border-stone-200 bg-white p-5">
                      <div className="h-3.5 w-28 animate-pulse rounded bg-stone-200" />
                      <div className="mt-3 space-y-2">
                        <div className="h-3.5 w-full animate-pulse rounded bg-stone-100" />
                        <div className="h-3.5 w-3/4 animate-pulse rounded bg-stone-100" />
                      </div>
                    </div>

                    <div className="rounded-2xl border border-stone-200 bg-white p-5">
                      <div className="h-3.5 w-32 animate-pulse rounded bg-stone-200" />
                      <div className="mt-3 space-y-2">
                        <div className="h-3.5 w-full animate-pulse rounded bg-stone-100" />
                        <div className="h-3.5 w-2/3 animate-pulse rounded bg-stone-100" />
                      </div>
                    </div>

                    <div className="rounded-2xl border border-stone-200 bg-white p-5 md:col-span-3">
                      <div className="h-3.5 w-32 animate-pulse rounded bg-stone-200" />
                      <div className="mt-6 flex items-end gap-3 pt-2">
                        {[40, 70, 55, 90, 65, 80, 45, 60].map((h, i) => (
                          <div
                            key={i}
                            className="w-6 animate-pulse rounded-md bg-stone-200"
                            style={{ height: `${h}px` }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-5 md:grid-cols-3">
                    <div className="rounded-2xl border border-stone-200 bg-white p-5">
                      <p className="text-xs font-semibold text-stone-500">
                        Total Anonymous Scans ({analytics.days}d)
                      </p>
                      <p className="mt-2 text-3xl font-extrabold text-stone-900">
                        {analytics.totalScans}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-stone-200 bg-white p-5">
                      <p className="text-xs font-semibold text-stone-500">
                        Device Type Split
                      </p>
                      <div className="mt-2 space-y-1.5 text-xs">
                        {analytics.scansByDevice.length === 0 ? (
                          <p className="text-stone-400">No scans recorded yet.</p>
                        ) : (
                          analytics.scansByDevice.map((d) => (
                            <div
                              key={d.device}
                              className="flex items-center justify-between font-semibold"
                            >
                              <span className="uppercase">{d.device}</span>
                              <span>{d.count}</span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-stone-200 bg-white p-5">
                      <p className="text-xs font-semibold text-stone-500">
                        Scans by QR / Table
                      </p>
                      <div className="mt-2 space-y-1.5 text-xs">
                        {analytics.scansByTable.length === 0 ? (
                          <p className="text-stone-400">No scans recorded yet.</p>
                        ) : (
                          analytics.scansByTable.map((t) => (
                            <div
                              key={t.label}
                              className="flex items-center justify-between font-semibold"
                            >
                              <span>{t.label}</span>
                              <span>{t.count}</span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-stone-200 bg-white p-5 md:col-span-3">
                      <p className="text-xs font-bold text-stone-700">
                        Daily Scans Trend
                      </p>
                      {analytics.scansByDay.length === 0 ? (
                        <p className="mt-4 text-xs text-stone-400">
                          Scan your live QR menu to start seeing daily scan counts!
                        </p>
                      ) : (
                        <div className="mt-4 flex items-end gap-2 overflow-x-auto pt-4">
                          {analytics.scansByDay.map((d) => {
                            const max = Math.max(
                              ...analytics.scansByDay.map((x) => x.count),
                              1
                            );
                            const pct = Math.max(12, Math.round((d.count / max) * 100));
                            return (
                              <div
                                key={d.day}
                                className="flex min-w-[44px] flex-col items-center gap-1"
                              >
                                <span className="text-[11px] font-bold text-stone-700">
                                  {d.count}
                                </span>
                                <div className="flex h-24 w-6 items-end rounded-md bg-stone-100">
                                  <div
                                    className="w-full rounded-md bg-brand-600"
                                    style={{ height: `${pct}%` }}
                                  />
                                </div>
                                <span className="text-[10px] text-stone-500">
                                  {d.day.slice(5)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* PROFILE & SETTINGS TAB */}
            {tab === "profile" && (
              <div className="mt-6 grid gap-6 lg:grid-cols-12">
                <form
                  onSubmit={(e) => handleProfileSave(e, false)}
                  className="space-y-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm lg:col-span-7"
                >
                  <h2 className="text-lg font-extrabold">Restaurant Settings</h2>
                  {Boolean(restaurant.slug_locked) && (
                    <div className="flex items-center gap-2 rounded-xl bg-stone-100 p-3 text-xs text-stone-700">
                      <Lock className="h-4 w-4 shrink-0" />
                      <span>
                        Slug <code>/m/{restaurant.slug}</code> is locked because QR
                        codes have been generated. You can safely rename the display
                        name without breaking printed QRs!
                      </span>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-stone-700">
                      Display Name
                    </label>
                    <input
                      required
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700">
                      Address
                    </label>
                    <textarea
                      required
                      rows={2}
                      value={editAddress}
                      onChange={(e) => setEditAddress(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-bold text-stone-700">
                        Phone
                      </label>
                      <input
                        required
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-stone-700">
                        Email
                      </label>
                      <input
                        required
                        type="email"
                        value={editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-stone-700">
                        Currency
                      </label>
                      <select
                        value={editCurrency}
                        onChange={(e) => setEditCurrency(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                      >
                        {SUPPORTED_CURRENCIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.code}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700">
                      Logo Image (max 5 MB)
                    </label>
                    <div className="mt-2 flex flex-wrap items-center gap-4">
                      {editLogo ? (
                        <img
                          src={editLogo}
                          alt="Hotel logo preview"
                          className="h-16 w-16 shrink-0 rounded-2xl border border-stone-200 bg-stone-50 object-cover shadow-sm"
                        />
                      ) : (
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-stone-50 text-[11px] font-semibold text-stone-400">
                          No logo
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-stone-300 px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-50">
                          <Upload className="h-4 w-4" />
                          <span>
                            {logoUploading
                              ? "Uploading..."
                              : editLogo
                                ? "Replace Logo"
                                : "Upload Logo"}
                          </span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleLogoUpload}
                            className="hidden"
                          />
                        </label>
                        {editLogo && (
                          <button
                            type="button"
                            onClick={() => setEditLogo(null)}
                            className="rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-50"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <button
                      type="submit"
                      className="rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-bold text-white"
                    >
                      Save Changes
                    </button>
                    <button
                      type="button"
                      onClick={() => setArchiveModalOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-4 py-2.5 text-xs font-bold text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Archive Restaurant
                    </button>
                  </div>
                </form>

                <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm lg:col-span-5">
                  <h3 className="text-base font-extrabold">
                    Recent Notifications Log
                  </h3>
                  <div className="mt-4 space-y-3">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-stone-400">
                        No notifications sent yet.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className="rounded-xl border border-stone-100 bg-stone-50 p-3 text-xs"
                        >
                          <p className="font-bold text-stone-900">{n.subject}</p>
                          <p className="mt-0.5 text-stone-600">{n.body}</p>
                          <p className="mt-1 text-[10px] uppercase text-stone-400">
                            {n.channel} · {new Date(n.created_at).toLocaleString()}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
            </div>
          </div>
        )}
        {deleteMenuTarget && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
            onClick={() => setDeleteMenuTarget(null)}
          >
            <div
              className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-2.5 text-red-600">
                <AlertTriangle className="h-5 w-5 shrink-0" />
                <h3 className="text-lg font-extrabold text-stone-900">
                  Delete Menu?
                </h3>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-stone-600">
                Are you sure you want to delete{" "}
                <strong>{deleteMenuTarget.name}</strong>? This will permanently
                remove the menu along with all its categories, items, and QR
                code links. This action cannot be undone.
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteMenuTarget(null)}
                  className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deletingMenu}
                  onClick={handleDeleteMenu}
                  className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {deletingMenu ? "Deleting..." : "Delete Menu"}
                </button>
              </div>
            </div>
          </div>
        )}

        {deleteQrTarget && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
            onClick={() => setDeleteQrTarget(null)}
          >
            <div
              className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-lg font-extrabold text-stone-900">
                Delete{" "}
                {deleteQrTarget.table_label
                  ? `Table ${deleteQrTarget.table_label} QR`
                  : "Main Menu QR"}
                ?
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-stone-600">
                This will permanently remove this QR code from your dashboard.
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteQrTarget(null)}
                  className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeleteQr}
                  className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
                >
                  Delete Permanently
                </button>
              </div>
            </div>
          </div>
        )}

        {archiveModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
            onClick={() => setArchiveModalOpen(false)}
          >
            <div
              className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-lg font-extrabold text-stone-900">
                Archive Restaurant?
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-stone-600">
                Archiving <strong>{restaurant.name}</strong> will show a friendly
                unavailable page on its public menu link without deleting your data.
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setArchiveModalOpen(false)}
                  className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSoftDelete}
                  className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
                >
                  Archive Restaurant
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
