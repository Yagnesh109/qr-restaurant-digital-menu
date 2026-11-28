import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { ok, fail } from "@/lib/api-response";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  ensureSeeded();
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const db = getDb();
  const logs = db
    .prepare("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 200")
    .all();

  return ok({ logs });
}
