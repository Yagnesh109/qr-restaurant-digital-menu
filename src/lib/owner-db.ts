import { getDb, type AppDb } from "@/db";

const ensuredDbs = new WeakSet<AppDb>();

/**
 * Safely ensures backward-compatible owner-panel tables and columns exist
 * on both PostgreSQL and SQLite without breaking existing databases.
 */
export async function ensureOwnerExtensions(): Promise<void> {
  const db = getDb();
  if (ensuredDbs.has(db)) return;

  if (db.isPostgres) {
    await db.exec(`
      ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS subscription_active INTEGER NOT NULL DEFAULT 1;
      ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS description TEXT;
      ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS cuisine_type TEXT;
      ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS opening_hours TEXT;
      ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS cover_image_url TEXT;

      ALTER TABLE categories ADD COLUMN IF NOT EXISTS is_enabled INTEGER NOT NULL DEFAULT 1;
      ALTER TABLE items ADD COLUMN IF NOT EXISTS is_featured INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE qr_codes ADD COLUMN IF NOT EXISTS is_active INTEGER NOT NULL DEFAULT 1;

      ALTER TABLE notifications ADD COLUMN IF NOT EXISTS is_read INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE notifications ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'system';

      ALTER TABLE orders ADD COLUMN IF NOT EXISTS order_code TEXT;
      ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_name TEXT;
      ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancel_reason TEXT;
      ALTER TABLE orders ADD COLUMN IF NOT EXISTS status_history_json TEXT;

      CREATE TABLE IF NOT EXISTS restaurant_tables (
        id TEXT PRIMARY KEY,
        restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
        table_label TEXT NOT NULL,
        capacity INTEGER NOT NULL DEFAULT 4,
        zone TEXT,
        qr_code_id TEXT REFERENCES qr_codes(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (restaurant_id, table_label)
      );
      CREATE INDEX IF NOT EXISTS idx_restaurant_tables_restaurant ON restaurant_tables(restaurant_id);
    `);
  } else {
    const alters = [
      "ALTER TABLE restaurants ADD COLUMN subscription_active INTEGER NOT NULL DEFAULT 1",
      "ALTER TABLE restaurants ADD COLUMN description TEXT",
      "ALTER TABLE restaurants ADD COLUMN cuisine_type TEXT",
      "ALTER TABLE restaurants ADD COLUMN opening_hours TEXT",
      "ALTER TABLE restaurants ADD COLUMN cover_image_url TEXT",
      "ALTER TABLE categories ADD COLUMN is_enabled INTEGER NOT NULL DEFAULT 1",
      "ALTER TABLE items ADD COLUMN is_featured INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE qr_codes ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1",
      "ALTER TABLE notifications ADD COLUMN is_read INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE notifications ADD COLUMN category TEXT NOT NULL DEFAULT 'system'",
      "ALTER TABLE orders ADD COLUMN order_code TEXT",
      "ALTER TABLE orders ADD COLUMN customer_name TEXT",
      "ALTER TABLE orders ADD COLUMN cancel_reason TEXT",
      "ALTER TABLE orders ADD COLUMN status_history_json TEXT",
    ];
    for (const sql of alters) {
      try {
        await db.exec(sql);
      } catch {
        // Column already exists
      }
    }

    await db.exec(`
      CREATE TABLE IF NOT EXISTS restaurant_tables (
        id TEXT PRIMARY KEY,
        restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
        table_label TEXT NOT NULL,
        capacity INTEGER NOT NULL DEFAULT 4,
        zone TEXT,
        qr_code_id TEXT REFERENCES qr_codes(id) ON DELETE SET NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE (restaurant_id, table_label)
      );
      CREATE INDEX IF NOT EXISTS idx_restaurant_tables_restaurant ON restaurant_tables(restaurant_id);
    `);
  }

  ensuredDbs.add(db);
}

export function resetOwnerExtensionsForTests(): void {
  // No-op: WeakSet automatically scopes to each AppDb instance
}
