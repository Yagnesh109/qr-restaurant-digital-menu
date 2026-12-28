import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { getCurrentUser } from "@/lib/auth";
import { ensureOwnerExtensions } from "@/lib/owner-db";

const patchSchema = z.object({
  is_read: z.boolean(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  await ensureOwnerExtensions();
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return fail("Invalid input.", 400);

  const db = getDb();
  const existing = await db
    .prepare("SELECT id FROM notifications WHERE id = ? AND user_id = ?")
    .get(id, user.id);
  if (!existing) return fail("Notification not found.", 404);

  await db
    .prepare("UPDATE notifications SET is_read = ? WHERE id = ? AND user_id = ?")
    .run(parsed.data.is_read ? 1 : 0, id, user.id);

  return ok({ id, is_read: parsed.data.is_read });
}
