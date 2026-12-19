import { NextRequest } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { ok, fail } from "@/lib/api-response";
import { getCurrentAdmin } from "@/lib/auth";

export async function GET(req: NextRequest) {
  await ensureSeeded();
  const user = await getCurrentAdmin();
  if (!user || user.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const q = (req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
  if (q.length < 2) {
    return ok({
      restaurants: [],
      templates: [],
      abuseReports: [],
      auditLogs: [],
    });
  }

  const pattern = `%${q}%`;
  const db = getDb();

  const [restaurants, templates, abuseReports, auditLogs] = await Promise.all([
    db
      .prepare(
        `SELECT id, name, slug, status
         FROM restaurants
         WHERE deleted_at IS NULL
           AND (LOWER(name) LIKE ? OR LOWER(slug) LIKE ? OR LOWER(contact_email) LIKE ?)
         ORDER BY created_at DESC
         LIMIT 5`
      )
      .all(pattern, pattern, pattern),
    db
      .prepare(
        `SELECT id, name, category_tag, is_active
         FROM templates
         WHERE LOWER(name) LIKE ? OR LOWER(category_tag) LIKE ? OR LOWER(description) LIKE ?
         ORDER BY created_at DESC
         LIMIT 5`
      )
      .all(pattern, pattern, pattern),
    db
      .prepare(
        `SELECT a.id, a.reason, a.status, r.name as restaurant_name
         FROM abuse_reports a
         INNER JOIN restaurants r ON r.id = a.restaurant_id
         WHERE LOWER(a.reason) LIKE ? OR LOWER(COALESCE(a.details, '')) LIKE ? OR LOWER(r.name) LIKE ?
         ORDER BY a.created_at DESC
         LIMIT 5`
      )
      .all(pattern, pattern, pattern),
    db
      .prepare(
        `SELECT id, action, target_type, actor_email, reason
         FROM audit_logs
         WHERE LOWER(action) LIKE ? OR LOWER(COALESCE(actor_email, '')) LIKE ? OR LOWER(COALESCE(reason, '')) LIKE ?
         ORDER BY created_at DESC
         LIMIT 5`
      )
      .all(pattern, pattern, pattern),
  ]);

  return ok({ restaurants, templates, abuseReports, auditLogs });
}
