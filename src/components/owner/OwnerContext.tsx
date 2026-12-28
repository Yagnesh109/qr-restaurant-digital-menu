"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, AlertTriangle, X } from "lucide-react";
import type { RestaurantSummary } from "@/types/menu";

export interface OwnerUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  verified: boolean;
}

interface ToastItem {
  id: number;
  type: "success" | "error";
  message: string;
}

interface OwnerContextValue {
  user: OwnerUser | null;
  restaurants: RestaurantSummary[];
  selectedRestaurantId: string | null;
  selectedRestaurant: RestaurantSummary | null;
  setSelectedRestaurantId: (id: string | null) => void;
  loading: boolean;
  unreadNotifications: number;
  refreshRestaurants: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  refreshUser: () => Promise<void>;
  notify: (message: string) => void;
  notifyError: (message: string) => void;
}

const STORAGE_KEY = "menupulse_selected_restaurant_id";

const OwnerContext = createContext<OwnerContextValue | null>(null);

export function OwnerProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<OwnerUser | null>(null);
  const [restaurants, setRestaurants] = useState<RestaurantSummary[]>([]);
  const [selectedRestaurantId, setSelectedIdState] = useState<string | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastCounter = useRef(0);

  const pushToast = useCallback((type: "success" | "error", message: string) => {
    const id = ++toastCounter.current;
    setToasts((prev) => [...prev.slice(-2), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const notify = useCallback((msg: string) => pushToast("success", msg), [pushToast]);
  const notifyError = useCallback((msg: string) => pushToast("error", msg), [pushToast]);

  const setSelectedRestaurantId = useCallback((id: string | null) => {
    setSelectedIdState(id);
    if (typeof window !== "undefined") {
      if (id) {
        window.localStorage.setItem(STORAGE_KEY, id);
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    }
  }, []);

  const syncSelectedWithList = useCallback((list: RestaurantSummary[]) => {
    setSelectedIdState((prev) => {
      const stored =
        typeof window !== "undefined"
          ? window.localStorage.getItem(STORAGE_KEY)
          : null;
      const candidate = prev ?? stored;
      if (candidate && list.some((r) => r.id === candidate)) {
        return candidate;
      }
      if (list.length === 1) {
        if (typeof window !== "undefined") {
          window.localStorage.setItem(STORAGE_KEY, list[0].id);
        }
        return list[0].id;
      }
      if (stored && !list.some((r) => r.id === stored) && typeof window !== "undefined") {
        window.localStorage.removeItem(STORAGE_KEY);
      }
      return null;
    });
  }, []);

  const refreshUser = useCallback(async () => {
    const res = await fetch("/api/auth/me");
    if (res.status === 401) {
      router.push("/auth/login");
      return;
    }
    if (res.ok) {
      const data = await res.json();
      if (data.user?.role === "admin") {
        router.push("/admin");
        return;
      }
      setUser(data.user);
    }
  }, [router]);

  const refreshRestaurants = useCallback(async () => {
    const res = await fetch("/api/restaurants");
    if (res.ok) {
      const data = await res.json();
      const list: RestaurantSummary[] = data.restaurants || [];
      setRestaurants(list);
      syncSelectedWithList(list);
    }
  }, [syncSelectedWithList]);

  const refreshNotifications = useCallback(async () => {
    const res = await fetch("/api/notifications");
    if (res.ok) {
      const data = await res.json();
      setUnreadNotifications(Number(data.unreadCount || 0));
    }
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const [meRes, rRes, nRes] = await Promise.all([
          fetch("/api/auth/me"),
          fetch("/api/restaurants"),
          fetch("/api/notifications"),
        ]);
        if (!active) return;

        if (!meRes.ok) {
          router.push("/auth/login");
          return;
        }
        const meData = await meRes.json();
        if (meData.user?.role === "admin") {
          router.push("/admin");
          return;
        }
        setUser(meData.user);

        if (rRes.ok) {
          const rData = await rRes.json();
          const list: RestaurantSummary[] = rData.restaurants || [];
          setRestaurants(list);
          syncSelectedWithList(list);
        }

        if (nRes.ok) {
          const nData = await nRes.json();
          setUnreadNotifications(Number(nData.unreadCount || 0));
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    init();
    return () => {
      active = false;
    };
  }, [router, syncSelectedWithList]);

  const selectedRestaurant = useMemo(
    () => restaurants.find((r) => r.id === selectedRestaurantId) || null,
    [restaurants, selectedRestaurantId]
  );

  const value = useMemo<OwnerContextValue>(
    () => ({
      user,
      restaurants,
      selectedRestaurantId,
      selectedRestaurant,
      setSelectedRestaurantId,
      loading,
      unreadNotifications,
      refreshRestaurants,
      refreshNotifications,
      refreshUser,
      notify,
      notifyError,
    }),
    [
      user,
      restaurants,
      selectedRestaurantId,
      selectedRestaurant,
      setSelectedRestaurantId,
      loading,
      unreadNotifications,
      refreshRestaurants,
      refreshNotifications,
      refreshUser,
      notify,
      notifyError,
    ]
  );

  return (
    <OwnerContext.Provider value={value}>
      {children}
      {/* Shared Toast Stack */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-5 right-5 z-[100] flex flex-col gap-2"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex max-w-sm items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-bold shadow-xl transition ${
              t.type === "success"
                ? "border-emerald-200 bg-white text-stone-900"
                : "border-red-200 bg-red-50 text-red-800"
            }`}
          >
            {t.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
            )}
            <span className="flex-1">{t.message}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              aria-label="Dismiss notification"
              className="rounded-md p-0.5 text-stone-400 hover:text-stone-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </OwnerContext.Provider>
  );
}

export function useOwner(): OwnerContextValue {
  const ctx = useContext(OwnerContext);
  if (!ctx) {
    throw new Error("useOwner must be used inside OwnerProvider");
  }
  return ctx;
}
