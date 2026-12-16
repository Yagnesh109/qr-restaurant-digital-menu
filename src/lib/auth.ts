import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import type {
  CategoryRecord,
  ItemRecord,
  MenuRecord,
  QRCodeRecord,
  RestaurantRecord,
  UserRecord,
  UserRole,
} from "@/types/menu";

const ACCESS_COOKIE = "qrmenu_access";
const REFRESH_COOKIE = "qrmenu_refresh";
const ADMIN_ACCESS_COOKIE = "qrmenu_admin_access";
const ADMIN_REFRESH_COOKIE = "qrmenu_admin_refresh";

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 10;

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ||
    "dev-qr-menu-platform-secret-key-at-least-32-chars";
  return new TextEncoder().encode(secret);
}

export interface SessionPayload {
  sub: string;
  email: string;
  role: UserRole;
  name: string;
}

export async function signAccessToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    email: payload.email,
    role: payload.role,
    name: payload.name,
    type: "access",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime("2h")
    .sign(getJwtSecret());
}

export async function signRefreshToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    email: payload.email,
    role: payload.role,
    name: payload.name,
    type: "refresh",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function verifyToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.sub || !payload.email || !payload.role) {
      return null;
    }
    return {
      sub: String(payload.sub),
      email: String(payload.email),
      role: payload.role as UserRole,
      name: String(payload.name || ""),
    };
  } catch {
    return null;
  }
}

export async function setAuthCookies(
  user: {
    id: string;
    email: string;
    role: UserRole;
    name: string;
  },
  portal: "owner" | "admin" = "owner"
): Promise<void> {
  const payload: SessionPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
  };
  const access = await signAccessToken(payload);
  const refresh = await signRefreshToken(payload);
  const cookieStore = await cookies();
  const isProd = process.env.NODE_ENV === "production";
  const accessName = portal === "admin" ? ADMIN_ACCESS_COOKIE : ACCESS_COOKIE;
  const refreshName = portal === "admin" ? ADMIN_REFRESH_COOKIE : REFRESH_COOKIE;

  cookieStore.set(accessName, access, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: 60 * 60 * 2,
  });

  cookieStore.set(refreshName, refresh, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearAuthCookies(portal?: "owner" | "admin"): Promise<void> {
  const cookieStore = await cookies();
  if (!portal || portal === "owner") {
    cookieStore.delete(ACCESS_COOKIE);
    cookieStore.delete(REFRESH_COOKIE);
  }
  if (!portal || portal === "admin") {
    cookieStore.delete(ADMIN_ACCESS_COOKIE);
    cookieStore.delete(ADMIN_REFRESH_COOKIE);
  }
}

export async function getCurrentUser(
  portal?: "owner" | "admin"
): Promise<UserRecord | null> {
  const cookieStore = await cookies();
  const primaryAccess =
    portal === "admin" ? ADMIN_ACCESS_COOKIE : ACCESS_COOKIE;
  const primaryRefresh =
    portal === "admin" ? ADMIN_REFRESH_COOKIE : REFRESH_COOKIE;
  const fallbackAccess =
    portal === "admin" ? ACCESS_COOKIE : ADMIN_ACCESS_COOKIE;
  const fallbackRefresh =
    portal === "admin" ? REFRESH_COOKIE : ADMIN_REFRESH_COOKIE;

  const access = cookieStore.get(primaryAccess)?.value;
  let session = access ? await verifyToken(access) : null;

  if (!session) {
    const refresh = cookieStore.get(primaryRefresh)?.value;
    session = refresh ? await verifyToken(refresh) : null;
  }

  if (!session) {
    const fbAccess = cookieStore.get(fallbackAccess)?.value;
    session = fbAccess ? await verifyToken(fbAccess) : null;
  }

  if (!session) {
    const fbRefresh = cookieStore.get(fallbackRefresh)?.value;
    session = fbRefresh ? await verifyToken(fbRefresh) : null;
  }

  if (!session) return null;
  await ensureSeeded();
  const db = getDb();
  const user = (await db
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(session.sub)) as UserRecord | undefined;

  return user ?? null;
}

export async function getCurrentAdmin(): Promise<UserRecord | null> {
  return getCurrentUser("admin");
}

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10);
}

export function verifyPassword(password: string, hash: string): boolean {
  return bcrypt.compareSync(password, hash);
}

export function isUserLockedOut(user: UserRecord): boolean {
  if (!user.lockout_until) return false;
  return new Date(user.lockout_until).getTime() > Date.now();
}

export async function recordFailedLogin(userId: string, currentAttempts: number): Promise<void> {
  const db = getDb();
  const nextAttempts = currentAttempts + 1;
  if (nextAttempts >= MAX_FAILED_ATTEMPTS) {
    const lockoutUntil = new Date(
      Date.now() + LOCKOUT_MINUTES * 60 * 1000
    ).toISOString();
    await db.prepare(
      "UPDATE users SET failed_login_attempts = ?, lockout_until = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(nextAttempts, lockoutUntil, userId);
  } else {
    await db.prepare(
      "UPDATE users SET failed_login_attempts = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(nextAttempts, userId);
  }
}

export async function resetLoginAttempts(userId: string): Promise<void> {
  const db = getDb();
  await db.prepare(
    "UPDATE users SET failed_login_attempts = 0, lockout_until = NULL, updated_at = datetime('now') WHERE id = ?"
  ).run(userId);
}

/**
 * Central Tenant-Isolation Guards (FR-F-04, Section 11, Section 7.10).
 * Every restaurant-owned query filters by the authenticated owner's user id.
 */
export async function assertRestaurantOwnership(
  restaurantId: string,
  ownerId: string
): Promise<RestaurantRecord | null> {
  const db = getDb();
  const row = (await db
    .prepare(
      "SELECT * FROM restaurants WHERE id = ? AND owner_id = ? AND deleted_at IS NULL"
    )
    .get(restaurantId, ownerId)) as RestaurantRecord | undefined;
  return row ?? null;
}

export async function assertMenuOwnership(
  menuId: string,
  ownerId: string
): Promise<{ menu: MenuRecord; restaurant: RestaurantRecord } | null> {
  const db = getDb();
  const menu = (await db
    .prepare("SELECT * FROM menus WHERE id = ?")
    .get(menuId)) as MenuRecord | undefined;
  if (!menu) return null;

  const restaurant = await assertRestaurantOwnership(menu.restaurant_id, ownerId);
  if (!restaurant) return null;
  return { menu, restaurant };
}

export async function assertCategoryOwnership(
  categoryId: string,
  ownerId: string
): Promise<{ category: CategoryRecord; menu: MenuRecord; restaurant: RestaurantRecord } | null> {
  const db = getDb();
  const category = (await db
    .prepare("SELECT * FROM categories WHERE id = ?")
    .get(categoryId)) as CategoryRecord | undefined;
  if (!category) return null;

  const owned = await assertMenuOwnership(category.menu_id, ownerId);
  if (!owned) return null;
  return { category, ...owned };
}

export async function assertItemOwnership(
  itemId: string,
  ownerId: string
): Promise<{
  item: ItemRecord;
  category: CategoryRecord;
  menu: MenuRecord;
  restaurant: RestaurantRecord;
} | null> {
  const db = getDb();
  const item = (await db
    .prepare("SELECT * FROM items WHERE id = ?")
    .get(itemId)) as ItemRecord | undefined;
  if (!item) return null;

  const owned = await assertCategoryOwnership(item.category_id, ownerId);
  if (!owned) return null;
  return { item, ...owned };
}

export async function assertQrOwnership(
  qrId: string,
  ownerId: string
): Promise<{ qr: QRCodeRecord; restaurant: RestaurantRecord } | null> {
  const db = getDb();
  const qr = (await db
    .prepare("SELECT * FROM qr_codes WHERE id = ?")
    .get(qrId)) as QRCodeRecord | undefined;
  if (!qr) return null;

  const restaurant = await assertRestaurantOwnership(qr.restaurant_id, ownerId);
  if (!restaurant) return null;
  return { qr, restaurant };
}
