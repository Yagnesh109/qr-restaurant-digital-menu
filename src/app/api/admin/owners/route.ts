import { NextRequest } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { ok, fail } from "@/lib/api-response";
import { getCurrentAdmin } from "@/lib/auth";

export async function GET(req: NextRequest) {
  await ensureSeeded();
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const q = (req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
  const status = req.nextUrl.searchParams.get("status") || "all";

  const db = getDb();
  let sql = `
    SELECT
      u.id,
      u.name,
      u.email,
      u.phone,
      u.verified,
      u.lockout_until,
      u.created_at,
      u.updated_at,
      (SELECT COUNT(*) FROM restaurants r WHERE r.owner_id = u.id AND r.deleted_at IS NULL) as restaurant_count,
      (SELECT MAX(r.updated_at) FROM restaurants r WHERE r.owner_id = u.id AND r.deleted_at IS NULL) as last_restaurant_activity,
      (SELECT MAX(a.created_at) FROM audit_logs a WHERE a.actor_id = u.id) as last_audit_activity
    FROM users u
    WHERE u.role = 'owner'
  `;

  const params: string[] = [];
  if (q) {
    sql += " AND (LOWER(u.name) LIKE ? OR LOWER(u.email) LIKE ? OR LOWER(u.phone) LIKE ?)";
    const pattern = `%${q}%`;
    params.push(pattern, pattern, pattern);
  }

  sql += " ORDER BY u.created_at DESC";

  const rows = await db.prepare(sql).all<Record<string, unknown>>(...params);

  const now = Date.now();
  const owners = rows
    .map((row) => {
      const lockoutUntil = row.lockout_until ? String(row.lockout_until) : null;
      const isLocked = lockoutUntil ? new Date(lockoutUntil).getTime() > now : false;
      const isVerified = row.verified === 1 || row.verified === true;
      const accountStatus = isLocked ? "locked" : isVerified ? "verified" : "unverified";

      const candidates = [
        row.last_audit_activity,
        row.last_restaurant_activity,
        row.updated_at,
        row.created_at,
      ]
        .filter(Boolean)
        .map((v) => String(v))
        .sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

      return {
        id: String(row.id),
        name: String(row.name),
        email: String(row.email),
        phone: String(row.phone || ""),
        verified: isVerified,
        locked: isLocked,
        account_status: accountStatus,
        restaurant_count: Number(row.restaurant_count || 0),
        created_at: String(row.created_at),
        last_activity: candidates[0] || String(row.created_at),
      };
    })
    .filter((owner) => status === "all" || owner.account_status === status);

  return ok({ owners });
}
