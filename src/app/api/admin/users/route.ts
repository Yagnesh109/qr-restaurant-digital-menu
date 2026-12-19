import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { ok, fail } from "@/lib/api-response";
import { getCurrentAdmin } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

export async function GET(req: NextRequest) {
  await ensureSeeded();
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const q = (req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
  const role = req.nextUrl.searchParams.get("role") || "all";
  const status = req.nextUrl.searchParams.get("status") || "all";

  const db = getDb();
  let sql = `
    SELECT id, name, email, phone, role, verified, lockout_until, failed_login_attempts, created_at, updated_at
    FROM users
    WHERE 1=1
  `;
  const params: string[] = [];

  if (q) {
    sql += " AND (LOWER(name) LIKE ? OR LOWER(email) LIKE ? OR LOWER(phone) LIKE ?)";
    const p = `%${q}%`;
    params.push(p, p, p);
  }
  if (role !== "all") {
    sql += " AND role = ?";
    params.push(role);
  }
  sql += " ORDER BY created_at DESC";

  const rows = await db.prepare(sql).all<Record<string, unknown>>(...params);
  const nowMs = Date.now();
  const sevenDaysAgo = nowMs - 7 * 24 * 60 * 60 * 1000;

  const users = rows
    .map((r) => {
      const lockoutUntil = r.lockout_until ? String(r.lockout_until) : null;
      const isBlocked = lockoutUntil ? new Date(lockoutUntil).getTime() > nowMs : false;
      const isVerified = r.verified === 1 || r.verified === true;
      const createdAt = String(r.created_at);
      const isNew = new Date(createdAt).getTime() >= sevenDaysAgo;

      return {
        id: String(r.id),
        name: String(r.name),
        email: String(r.email),
        phone: String(r.phone || ""),
        role: String(r.role),
        verified: isVerified,
        is_blocked: isBlocked,
        is_new: isNew,
        account_status: isBlocked ? "blocked" : "active",
        lockout_until: lockoutUntil,
        block_reason: isBlocked ? "Account locked / blocked" : null,
        blocked_date: isBlocked ? String(r.updated_at) : null,
        blocked_by: isBlocked ? "Admin / Security Lockout" : null,
        created_at: createdAt,
        last_login: String(r.updated_at || createdAt),
      };
    })
    .filter((u) => status === "all" || u.account_status === status);

  return ok({ users });
}

const patchSchema = z.object({
  userId: z.string().min(1),
  action: z.enum(["block", "unblock"]),
  reason: z.string().trim().optional(),
});

export async function PATCH(req: NextRequest) {
  await ensureSeeded();
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return fail("Invalid payload.", 400);
  }

  const { userId, action, reason } = parsed.data;
  if (userId === admin.id && action === "block") {
    return fail("You cannot block your own admin account.", 400);
  }

  const db = getDb();
  const user = await db
    .prepare("SELECT id, email, name FROM users WHERE id = ?")
    .get<{ id: string; email: string; name: string }>(userId);
  if (!user) return fail("User not found.", 404);

  if (action === "block") {
    const blockedUntil = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
    await db
      .prepare(
        "UPDATE users SET lockout_until = ?, updated_at = datetime('now') WHERE id = ?"
      )
      .run(blockedUntil, userId);
  } else {
    await db
      .prepare(
        "UPDATE users SET lockout_until = NULL, failed_login_attempts = 0, updated_at = datetime('now') WHERE id = ?"
      )
      .run(userId);
  }

  await writeAuditLog({
    actorId: admin.id,
    actorEmail: admin.email,
    action: `user.${action}`,
    targetType: "user",
    targetId: userId,
    reason: reason || (action === "block" ? "Blocked by admin" : "Unblocked by admin"),
  });

  return ok({ message: `User ${action}ed successfully.` });
}
