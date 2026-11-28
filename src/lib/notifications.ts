import crypto from "node:crypto";
import { getDb } from "@/db";

export function queueNotification(params: {
  userId?: string | null;
  channel: "email" | "sms";
  recipient: string;
  subject: string;
  body: string;
}): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO notifications (id, user_id, channel, recipient, subject, body, status)
    VALUES (?, ?, ?, ?, ?, ?, 'sent')
  `).run(
    crypto.randomUUID(),
    params.userId ?? null,
    params.channel,
    params.recipient,
    params.subject,
    params.body
  );
}
