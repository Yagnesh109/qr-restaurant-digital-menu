import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { getCurrentUser, hashPassword, verifyPassword } from "@/lib/auth";
import { validatePasswordStrength } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const portal =
    req.nextUrl.searchParams.get("portal") === "admin" ? "admin" : undefined;
  const user = await getCurrentUser(portal);
  if (!user) return fail("Unauthorized", 401);
  return ok({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      verified: Boolean(user.verified),
    },
  });
}

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).optional(),
  phone: z.string().trim().min(7).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().optional(),
});

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);

  const body = await req.json();
  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Invalid input.", 400);
  }

  const db = getDb();
  let nextHash = user.password_hash;

  if (parsed.data.newPassword) {
    if (
      !parsed.data.currentPassword ||
      !verifyPassword(parsed.data.currentPassword, user.password_hash)
    ) {
      return fail("Current password is incorrect.", 400);
    }
    const pwErr = validatePasswordStrength(parsed.data.newPassword);
    if (pwErr) return fail(pwErr, 400);
    nextHash = hashPassword(parsed.data.newPassword);
  }

  const nextName = parsed.data.name ?? user.name;
  const nextPhone = parsed.data.phone ?? user.phone;

  await db.prepare(
    "UPDATE users SET name = ?, phone = ?, password_hash = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(nextName, nextPhone, nextHash, user.id);

  return ok({
    user: {
      id: user.id,
      name: nextName,
      email: user.email,
      phone: nextPhone,
      role: user.role,
      verified: Boolean(user.verified),
    },
  });
}
