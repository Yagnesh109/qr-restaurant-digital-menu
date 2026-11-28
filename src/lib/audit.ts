import crypto from "node:crypto";
import { getDb } from "@/db";

export function writeAuditLog(params: {
  actorId: string | null;
  actorEmail: string | null;
  action: string;
  targetType: string;
  targetId: string;
  reason?: string | null;
  metadata?: Record<string, unknown>;
}): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO audit_logs (id, actor_id, actor_email, action, target_type, target_id, reason, metadata)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    crypto.randomUUID(),
    params.actorId,
    params.actorEmail,
    params.action,
    params.targetType,
    params.targetId,
    params.reason ?? null,
    params.metadata ? JSON.stringify(params.metadata) : null
  );
}

export function writeRestaurantStatusHistory(params: {
  restaurantId: string;
  fromStatus: string | null;
  toStatus: string;
  actorId: string | null;
  reason?: string | null;
}): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO restaurant_status_history (id, restaurant_id, from_status, to_status, actor_id, reason)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    crypto.randomUUID(),
    params.restaurantId,
    params.fromStatus,
    params.toStatus,
    params.actorId,
    params.reason ?? null
  );
}
