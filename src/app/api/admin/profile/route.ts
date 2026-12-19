import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { getCurrentAdmin, hashPassword, verifyPassword } from "@/lib/auth";
import { validatePasswordStrength } from "@/lib/validation";
import { writeAuditLog } from "@/lib/audit";

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  return ok({
    profile: {
      id: admin.id,
      name: admin.name,
      email: admin.email,
      phone: admin.phone,
      role: admin.role,
      verified: Boolean(admin.verified),
      created_at: admin.created_at,
      updated_at: admin.updated_at,
    },
  });
}

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(7).max(20),
});

export async function PATCH(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const body = await req.json();
  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return fail("Invalid profile details.", 400);
  }

  const db = getDb();
  await db
    .prepare("UPDATE users SET name = ?, phone = ?, updated_at = datetime('now') WHERE id = ?")
    .run(parsed.data.name, parsed.data.phone, admin.id);

  return ok({ message: "Profile updated." });
}

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
});

export async function POST(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const body = await req.json();
  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return fail("Invalid password payload.", 400);
  }

  const pwErr = validatePasswordStrength(parsed.data.newPassword);
  if (pwErr) return fail(pwErr, 400);

  if (!verifyPassword(parsed.data.currentPassword, admin.password_hash)) {
    return fail("Current password is incorrect.", 400);
  }

  const db = getDb();
  const newHash = hashPassword(parsed.data.newPassword);
  await db
    .prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?")
    .run(newHash, admin.id);

  await writeAuditLog({
    actorId: admin.id,
    actorEmail: admin.email,
    action: "admin.password_changed",
    targetType: "user",
    targetId: admin.id,
    reason: "Password updated from Admin Account page",
  });

  return ok({ message: "Password changed successfully." });
}
