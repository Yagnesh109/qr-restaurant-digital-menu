import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { menuCache } from "@/lib/cache";
import { ensureSubscriptionColumn, isSubscriptionActive } from "@/lib/subscription";
import { parseThemeSettings } from "@/lib/theme";
import type {
  CategoryRecord,
  CurrencyCode,
  ItemRecord,
  MenuRecord,
  PublishedMenuSnapshot,
  PublishedTranslationMap,
  RestaurantRecord,
  ThemeRecord,
} from "@/types/menu";

export async function buildMenuSnapshot(menuId: string): Promise<PublishedMenuSnapshot | null> {
  const db = getDb();
  const menu = (await db
    .prepare("SELECT * FROM menus WHERE id = ?")
    .get(menuId)) as MenuRecord | undefined;
  if (!menu) return null;

  const restaurant = (await db
    .prepare("SELECT * FROM restaurants WHERE id = ? AND deleted_at IS NULL")
    .get(menu.restaurant_id)) as RestaurantRecord | undefined;
  if (!restaurant) return null;

  let themeRaw: string | null = null;
  if (menu.theme_id) {
    const theme = (await db
      .prepare("SELECT * FROM themes WHERE id = ?")
      .get(menu.theme_id)) as ThemeRecord | undefined;
    themeRaw = theme?.settings ?? null;
  }

  const categories = (await db
    .prepare(
      "SELECT * FROM categories WHERE menu_id = ? ORDER BY sort_order ASC, created_at ASC"
    )
    .all(menuId)) as unknown as CategoryRecord[];
  const visibleCategories = categories.filter(
    (c) => c.is_enabled !== 0 && c.is_enabled !== false
  );

  const itemsByCat = new Map<string, ItemRecord[]>();
  const allItems = (await db
    .prepare(
      `SELECT i.* FROM items i
       INNER JOIN categories c ON c.id = i.category_id
       WHERE c.menu_id = ?
       ORDER BY i.sort_order ASC, i.created_at ASC`
    )
    .all(menuId)) as unknown as ItemRecord[];

  for (const item of allItems) {
    const list = itemsByCat.get(item.category_id) || [];
    list.push(item);
    itemsByCat.set(item.category_id, list);
  }

  const translationRows = (await db
    .prepare("SELECT * FROM menu_translations WHERE menu_id = ?")
    .all(menuId)) as unknown as Array<{
    language: string;
    entity_type: "category" | "item";
    entity_id: string;
    translated_name: string;
    translated_description: string | null;
  }>;

  const translations: PublishedTranslationMap = {};
  for (const row of translationRows) {
    if (!translations[row.language]) {
      translations[row.language] = { categories: {}, items: {} };
    }
    if (row.entity_type === "category") {
      translations[row.language].categories[row.entity_id] = {
        name: row.translated_name,
      };
    } else {
      translations[row.language].items[row.entity_id] = {
        name: row.translated_name,
        description: row.translated_description ?? "",
      };
    }
  }

  let availableLanguages: string[] = [menu.language || "en"];
  try {
    const parsed =
      typeof menu.available_languages === "string"
        ? (JSON.parse(menu.available_languages) as string[])
        : (menu.available_languages as string[]);
    if (Array.isArray(parsed) && parsed.length > 0) {
      availableLanguages = parsed;
    }
  } catch {
    // keep default
  }

  return {
    menuId: menu.id,
    menuName: menu.name,
    restaurantId: restaurant.id,
    restaurantName: restaurant.name,
    slug: restaurant.slug,
    shortCode: restaurant.short_code,
    logoUrl: restaurant.logo_url,
    address: restaurant.address,
    contactPhone: restaurant.contact_phone,
    currency: restaurant.currency as CurrencyCode,
    defaultLanguage: menu.language || "en",
    availableLanguages,
    theme: parseThemeSettings(themeRaw),
    categories: visibleCategories.map((c) => ({
      id: c.id,
      name: c.name,
      sortOrder: c.sort_order,
      items: (itemsByCat.get(c.id) || []).map((i) => ({
        id: i.id,
        name: i.name,
        description: i.description,
        price: i.price,
        imageUrl: i.image_url,
        isVeg: Boolean(i.is_veg),
        isAvailable: Boolean(i.is_available),
        sortOrder: i.sort_order,
      })),
    })),
    translations,
    publishedAt: new Date().toISOString(),
  };
}

export async function publishMenu(menuId: string): Promise<PublishedMenuSnapshot | null> {
  const db = getDb();
  const snapshot = await buildMenuSnapshot(menuId);
  if (!snapshot) return null;

  await db.prepare(
    `UPDATE menus
     SET status = 'published',
         published_snapshot = ?,
         published_at = datetime('now'),
         updated_at = datetime('now')
     WHERE id = ?`
  ).run(JSON.stringify(snapshot), menuId);

  menuCache.invalidateRestaurant(snapshot.slug, snapshot.shortCode);
  return snapshot;
}

/**
 * Rebuilds the live published snapshot and invalidates cache whenever an
 * already-published menu is edited, so existing QR codes always show latest data.
 */
export async function syncPublishedMenuIfLive(menuId: string): Promise<void> {
  const db = getDb();
  const row = (await db
    .prepare("SELECT status FROM menus WHERE id = ?")
    .get(menuId)) as { status: string } | undefined;
  if (row?.status === "published") {
    await publishMenu(menuId);
  }
}

export async function syncPublishedRestaurantMenus(restaurantId: string): Promise<void> {
  const db = getDb();
  const rows = (await db
    .prepare("SELECT id FROM menus WHERE restaurant_id = ? AND status = 'published'")
    .all(restaurantId)) as Array<{ id: string }>;
  for (const row of rows) {
    await publishMenu(row.id);
  }
}

export async function unpublishMenu(menuId: string): Promise<void> {
  const db = getDb();
  const row = (await db
    .prepare(
      `SELECT r.slug, r.short_code
       FROM menus m
       INNER JOIN restaurants r ON r.id = m.restaurant_id
       WHERE m.id = ?`
    )
    .get(menuId)) as { slug: string; short_code: string } | undefined;

  await db.prepare(
    `UPDATE menus
     SET status = 'draft',
         updated_at = datetime('now')
     WHERE id = ?`
  ).run(menuId);

  if (row) {
    menuCache.invalidateRestaurant(row.slug, row.short_code);
  }
}

export type PublicLookupResult =
  | { state: "not_found" }
  | { state: "unavailable"; restaurantName: string; reason: "suspended" | "inactive" | "pending" }
  | { state: "not_published"; restaurantName: string }
  | {
      state: "ok";
      restaurant: {
        id: string;
        name: string;
        slug: string;
        shortCode: string;
        logoUrl: string | null;
        address: string;
        contactPhone: string;
        currency: CurrencyCode;
      };
      menus: PublishedMenuSnapshot[];
      activeMenu: PublishedMenuSnapshot;
    };

/**
 * Cache-first lookup for /m/<slug> and /q/<code> (FR-PM-01, FR-PM-04, FR-PM-07, BR-4).
 */
export async function getPublicRestaurantData(
  identifier: { slug?: string; shortCode?: string; menuId?: string }
): Promise<PublicLookupResult> {
  await ensureSeeded();
  await ensureSubscriptionColumn();
  const cacheKey = identifier.slug
    ? `public:slug:${identifier.slug}:${identifier.menuId || "default"}`
    : `public:code:${identifier.shortCode}:${identifier.menuId || "default"}`;

  const db = getDb();
  const cached = menuCache.get<PublicLookupResult>(cacheKey);
  if (cached) {
    if (cached.state === "ok") {
      const live = (await db
        .prepare(
          "SELECT status, subscription_active, deleted_at FROM restaurants WHERE id = ?"
        )
        .get(cached.restaurant.id)) as
        | {
            status: string;
            subscription_active?: number | boolean;
            deleted_at: string | null;
          }
        | undefined;
      if (
        !live ||
        live.deleted_at ||
        !isSubscriptionActive(live) ||
        live.status !== "approved"
      ) {
        menuCache.invalidateRestaurant(
          cached.restaurant.slug,
          cached.restaurant.shortCode
        );
      } else {
        return cached;
      }
    } else {
      return cached;
    }
  }
  const restaurant = identifier.slug
    ? ((await db
        .prepare("SELECT * FROM restaurants WHERE slug = ?")
        .get(identifier.slug)) as RestaurantRecord | undefined)
    : ((await db
        .prepare("SELECT * FROM restaurants WHERE short_code = ?")
        .get(identifier.shortCode ?? "")) as RestaurantRecord | undefined);

  if (!restaurant) {
    return { state: "not_found" };
  }

  if (restaurant.deleted_at || !isSubscriptionActive(restaurant)) {
    const res: PublicLookupResult = {
      state: "unavailable",
      restaurantName: restaurant.name,
      reason: "inactive",
    };
    menuCache.set(cacheKey, res, 60);
    return res;
  }

  if (restaurant.status === "suspended" || restaurant.status === "rejected") {
    const res: PublicLookupResult = {
      state: "unavailable",
      restaurantName: restaurant.name,
      reason: "suspended",
    };
    menuCache.set(cacheKey, res, 60);
    return res;
  }

  if (restaurant.status !== "approved") {
    const res: PublicLookupResult = {
      state: "unavailable",
      restaurantName: restaurant.name,
      reason: "pending",
    };
    menuCache.set(cacheKey, res, 30);
    return res;
  }

  const publishedRows = (await db
    .prepare(
      `SELECT * FROM menus
       WHERE restaurant_id = ? AND status = 'published' AND published_snapshot IS NOT NULL
       ORDER BY published_at DESC`
    )
    .all(restaurant.id)) as unknown as MenuRecord[];

  if (publishedRows.length === 0) {
    const res: PublicLookupResult = {
      state: "not_published",
      restaurantName: restaurant.name,
    };
    menuCache.set(cacheKey, res, 30);
    return res;
  }

  const snapshots: PublishedMenuSnapshot[] = [];
  for (const row of publishedRows) {
    if (!row.published_snapshot) continue;
    try {
      const snap =
        typeof row.published_snapshot === "string"
          ? (JSON.parse(row.published_snapshot) as PublishedMenuSnapshot)
          : (row.published_snapshot as PublishedMenuSnapshot);
      snapshots.push(snap);
    } catch {
      // skip corrupted snapshot
    }
  }

  if (snapshots.length === 0) {
    return { state: "not_published", restaurantName: restaurant.name };
  }

  const activeMenu =
    (identifier.menuId
      ? snapshots.find((s) => s.menuId === identifier.menuId)
      : undefined) || snapshots[0];

  const result: PublicLookupResult = {
    state: "ok",
    restaurant: {
      id: restaurant.id,
      name: restaurant.name,
      slug: restaurant.slug,
      shortCode: restaurant.short_code,
      logoUrl: restaurant.logo_url,
      address: restaurant.address,
      contactPhone: restaurant.contact_phone,
      currency: restaurant.currency as CurrencyCode,
    },
    menus: snapshots,
    activeMenu,
  };

  menuCache.set(cacheKey, result, 120);
  return result;
}
