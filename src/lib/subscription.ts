import { getDb } from "@/db";

let subscriptionColumnEnsured = false;

export async function ensureSubscriptionColumn(): Promise<void> {
  if (subscriptionColumnEnsured) return;
  const db = getDb();
  if (db.isPostgres) {
    await db.exec(
      "ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS subscription_active INTEGER NOT NULL DEFAULT 1;"
    );
  } else {
    try {
      await db.exec(
        "ALTER TABLE restaurants ADD COLUMN subscription_active INTEGER NOT NULL DEFAULT 1"
      );
    } catch {
      // Column already exists
    }
  }
  subscriptionColumnEnsured = true;
}

export function isSubscriptionActive(
  restaurant: { subscription_active?: number | boolean | null } | null | undefined
): boolean {
  if (!restaurant) return false;
  return (
    restaurant.subscription_active !== 0 &&
    restaurant.subscription_active !== false
  );
}
