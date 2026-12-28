/* eslint-disable @typescript-eslint/no-explicit-any */
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

pg.types.setTypeParser(20, (val) => parseInt(val, 10));

export interface PreparedQuery {
  all<T = any>(...params: any[]): Promise<T[]>;
  get<T = any>(...params: any[]): Promise<T | undefined>;
  run(...params: any[]): Promise<{ changes: number }>;
}

export interface AppDb {
  isPostgres: boolean;
  query<T = any>(sql: string, params?: any[]): Promise<T[]>;
  prepare(sql: string): PreparedQuery;
  exec(sql: string): Promise<void>;
  close(): Promise<void>;
}

let dbInstance: AppDb | null = null;
let currentDbTarget: string | null = null;
let pgPoolInstance: pg.Pool | null = null;

export function normalizePostgresSql(sql: string): string {
  let paramIdx = 1;
  let normalized = sql.replace(/\?/g, () => `$${paramIdx++}`);

  // SQLite to PostgreSQL date/time conversions
  normalized = normalized.replace(/datetime\('now'\)/gi, "NOW()");
  normalized = normalized.replace(
    /datetime\('now',\s*(\$\d+)\)/gi,
    "NOW() + ($1)::interval"
  );
  normalized = normalized.replace(
    /substr\(scanned_at,\s*1,\s*10\)/gi,
    "TO_CHAR(scanned_at, 'YYYY-MM-DD')"
  );
  normalized = normalized.replace(
    /strftime\('%H',\s*scanned_at\)/gi,
    "TO_CHAR(scanned_at, 'HH24')"
  );
  // Boolean literals in SQL
  normalized = normalized.replace(/\b(verified|slug_locked|is_active|is_veg|is_available|is_enabled|is_featured|is_read)\s*=\s*1\b/gi, "$1 = TRUE");
  normalized = normalized.replace(/\b(verified|slug_locked|is_active|is_veg|is_available|is_enabled|is_featured|is_read)\s*=\s*0\b/gi, "$1 = FALSE");

  return normalized;
}

const SQLITE_SCHEMA = `
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'admin')),
  verified INTEGER NOT NULL DEFAULT 0,
  otp_code TEXT,
  otp_expires_at TEXT,
  reset_token TEXT,
  reset_expires_at TEXT,
  failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  lockout_until TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS restaurants (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  short_code TEXT UNIQUE NOT NULL,
  slug_locked INTEGER NOT NULL DEFAULT 0,
  logo_url TEXT,
  address TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'changes_required', 'rejected', 'suspended')),
  subscription_active INTEGER NOT NULL DEFAULT 1,
  review_notes TEXT,
  deleted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category_tag TEXT NOT NULL,
  description TEXT NOT NULL,
  preview_image TEXT,
  default_theme_settings TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS themes (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT REFERENCES restaurants(id) ON DELETE CASCADE,
  template_id TEXT REFERENCES templates(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  settings TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS menus (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  theme_id TEXT REFERENCES themes(id) ON DELETE SET NULL,
  language TEXT NOT NULL DEFAULT 'en',
  available_languages TEXT NOT NULL DEFAULT '["en"]',
  published_snapshot TEXT,
  published_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  menu_id TEXT NOT NULL REFERENCES menus(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS items (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL CHECK (price >= 0),
  image_url TEXT,
  is_veg INTEGER NOT NULL DEFAULT 1,
  is_available INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS qr_codes (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  menu_id TEXT NOT NULL REFERENCES menus(id) ON DELETE CASCADE,
  table_label TEXT,
  short_code TEXT NOT NULL,
  url TEXT NOT NULL,
  png_url TEXT,
  svg_url TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS scan_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  qr_code_id TEXT NOT NULL REFERENCES qr_codes(id) ON DELETE CASCADE,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  table_label TEXT,
  scanned_at TEXT NOT NULL DEFAULT (datetime('now')),
  device_type TEXT NOT NULL CHECK (device_type IN ('ios', 'android', 'other'))
);

CREATE TABLE IF NOT EXISTS restaurant_status_history (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL,
  actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  reason TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  actor_email TEXT,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  reason TEXT,
  metadata TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS abuse_reports (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  details TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  resolution_notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  resolved_at TEXT
);

CREATE TABLE IF NOT EXISTS menu_translations (
  id TEXT PRIMARY KEY,
  menu_id TEXT NOT NULL REFERENCES menus(id) ON DELETE CASCADE,
  language TEXT NOT NULL,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('category', 'item')),
  entity_id TEXT NOT NULL,
  translated_name TEXT NOT NULL,
  translated_description TEXT,
  UNIQUE (menu_id, language, entity_type, entity_id)
);

CREATE TABLE IF NOT EXISTS import_jobs (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  menu_id TEXT NOT NULL REFERENCES menus(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  total_rows INTEGER NOT NULL DEFAULT 0,
  valid_rows INTEGER NOT NULL DEFAULT 0,
  error_rows INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'validated',
  errors_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('email', 'sms')),
  recipient TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'sent',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_code TEXT,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  menu_id TEXT REFERENCES menus(id) ON DELETE SET NULL,
  table_number TEXT NOT NULL,
  customer_name TEXT,
  table_confirmed INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'preparing', 'ready', 'served', 'cancelled')),
  total_amount REAL NOT NULL DEFAULT 0,
  customer_notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  item_id TEXT REFERENCES items(id) ON DELETE SET NULL,
  item_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price REAL NOT NULL,
  notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_restaurants_owner ON restaurants(owner_id);
CREATE INDEX IF NOT EXISTS idx_restaurants_slug ON restaurants(slug);
CREATE INDEX IF NOT EXISTS idx_menus_restaurant ON menus(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_categories_menu ON categories(menu_id);
CREATE INDEX IF NOT EXISTS idx_items_category ON items(category_id);
CREATE INDEX IF NOT EXISTS idx_scan_events_qr ON scan_events(qr_code_id, scanned_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_restaurant ON orders(restaurant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
`;

export function getDb(): AppDb {
  const configured = (
    process.env.DATABASE_URL ||
    process.env.DATABASE_PATH ||
    path.join(process.cwd(), "data", "qrmenu.db")
  ).trim();

  if (dbInstance && currentDbTarget === configured) {
    return dbInstance;
  }

  const lower = configured.toLowerCase();
  const isPostgres =
    lower.startsWith("postgres://") || lower.startsWith("postgresql://");

  if (isPostgres) {
    if (!pgPoolInstance) {
      pgPoolInstance = new pg.Pool({
        connectionString: configured,
        ssl: { rejectUnauthorized: false },
        max: process.env.VERCEL ? 5 : 10,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000,
      });
    }

    const pool = pgPoolInstance;
    const pgDb: AppDb = {
      isPostgres: true,
      async query<T = any>(sql: string, params: any[] = []): Promise<T[]> {
        const pgSql = normalizePostgresSql(sql);
        const res = await pool.query(pgSql, params);
        return res.rows as T[];
      },
      prepare(sql: string): PreparedQuery {
        const pgSql = normalizePostgresSql(sql);
        return {
          async all<T = any>(...params: any[]): Promise<T[]> {
            const res = await pool.query(pgSql, params);
            return res.rows as T[];
          },
          async get<T = any>(...params: any[]): Promise<T | undefined> {
            const res = await pool.query(pgSql, params);
            return res.rows[0] as T | undefined;
          },
          async run(...params: any[]): Promise<{ changes: number }> {
            const res = await pool.query(pgSql, params);
            return { changes: res.rowCount ?? 0 };
          },
        };
      },
      async exec(sql: string): Promise<void> {
        await pool.query(sql);
      },
      async close(): Promise<void> {
        await pool.end();
      },
    };

    dbInstance = pgDb;
    currentDbTarget = configured;
    return pgDb;
  }

  // SQLite Fallback
  if (configured !== ":memory:") {
    const dir = path.dirname(configured);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const sqliteBuiltin = (
    process as unknown as {
      getBuiltinModule?: (id: string) => typeof import("node:sqlite") | undefined;
    }
  ).getBuiltinModule?.("node:sqlite");
  if (!sqliteBuiltin) {
    throw new Error(
      "SQLite fallback requires Node.js with node:sqlite support, or set DATABASE_URL to a PostgreSQL connection string."
    );
  }
  const { DatabaseSync } = sqliteBuiltin;
  const sqliteSync = new DatabaseSync(configured);
  sqliteSync.exec(SQLITE_SCHEMA);

  const bindSqlite = (params: any[]) =>
    params.map((p) => (typeof p === "boolean" ? (p ? 1 : 0) : p === undefined ? null : p));

  const sqliteDb: AppDb = {
    isPostgres: false,
    async query<T = any>(sql: string, params: any[] = []): Promise<T[]> {
      const stmt = sqliteSync.prepare(sql);
      return stmt.all(...bindSqlite(params)) as T[];
    },
    prepare(sql: string): PreparedQuery {
      const stmt = sqliteSync.prepare(sql);
      return {
        async all<T = any>(...params: any[]): Promise<T[]> {
          return stmt.all(...bindSqlite(params)) as T[];
        },
        async get<T = any>(...params: any[]): Promise<T | undefined> {
          return stmt.get(...bindSqlite(params)) as T | undefined;
        },
        async run(...params: any[]): Promise<{ changes: number }> {
          const res = stmt.run(...bindSqlite(params));
          return { changes: Number(res.changes) };
        },
      };
    },
    async exec(sql: string): Promise<void> {
      sqliteSync.exec(sql);
    },
    async close(): Promise<void> {
      sqliteSync.close();
    },
  };

  dbInstance = sqliteDb;
  currentDbTarget = configured;
  return sqliteDb;
}

export function resetDbForTests(): void {
  if (dbInstance) {
    dbInstance.close().catch(() => {});
  }
  dbInstance = null;
  currentDbTarget = null;
  if (pgPoolInstance) {
    pgPoolInstance.end().catch(() => {});
    pgPoolInstance = null;
  }
}
