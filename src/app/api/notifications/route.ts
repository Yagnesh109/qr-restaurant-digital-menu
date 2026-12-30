import { NextRequest } from "next/server";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { getCurrentUser } from "@/lib/auth";
import { ensureOwnerExtensions } from "@/lib/owner-db";

export async function GET(req: NextRequest) {
  await ensureOwnerExtensions();
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);

  const category = req.nextUrl.searchParams.get("category");
  const db = getDb();

  const rows = category && category !== "all"
    ? await db
        .prepare(
          "SELECT * FROM notifications WHERE user_id = ? AND category = ? ORDER BY created_at DESC LIMIT 100"
        )
        .all(user.id, category)
    : await db
        .prepare(
          "SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 100"
        )
        .all(user.id);

  const unreadCountRow = (await db
    .prepare(
      "SELECT COUNT(*) as c FROM notifications WHERE user_id = ? AND is_read = 0"
    )
    .get(user.id)) as { c: number | string } | undefined;

  return ok({
    notifications: rows,
    unreadCount: Number(unreadCountRow?.c || 0),
  });
}

export async function PATCH() {
  await ensureOwnerExtensions();
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);

  const db = getDb();
  await db
    .prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ?")
    .run(user.id);

  return ok({ message: "All notifications marked as read." });
}
