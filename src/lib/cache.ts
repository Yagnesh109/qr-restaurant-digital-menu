interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const globalCache = globalThis as unknown as {
  __qrMenuCache?: Map<string, CacheEntry<unknown>>;
};

function getStore(): Map<string, CacheEntry<unknown>> {
  if (!globalCache.__qrMenuCache) {
    globalCache.__qrMenuCache = new Map();
  }
  return globalCache.__qrMenuCache;
}

/**
 * In-memory Redis-compatible cache for published public menus (FR-PM-04).
 */
export const menuCache = {
  get<T>(key: string): T | null {
    const entry = getStore().get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      getStore().delete(key);
      return null;
    }
    return entry.value as T;
  },

  set<T>(key: string, value: T, ttlSeconds = 300): void {
    getStore().set(key, {
      value,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  },

  del(key: string): void {
    getStore().delete(key);
  },

  invalidateRestaurant(slug: string, shortCode?: string | null): void {
    const store = getStore();
    store.delete(`public:slug:${slug}`);
    if (shortCode) {
      store.delete(`public:code:${shortCode}`);
    }
    for (const k of Array.from(store.keys())) {
      if (
        k.startsWith(`public:slug:${slug}:`) ||
        (shortCode && k.startsWith(`public:code:${shortCode}:`))
      ) {
        store.delete(k);
      }
    }
  },
};
