import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { ok, fail } from "@/lib/api-response";
import { hashPassword } from "@/lib/auth";
import { queueNotification } from "@/lib/notifications";
import { validatePasswordStrength } from "@/lib/validation";

const requestResetSchema = z.object({
  step: z.enum(["request", "confirm"]),
  email: z.string().trim().email().toLowerCase(),
  otp: z.string().trim().optional(),
  newPassword: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = requestResetSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message || "Invalid input.", 400);
    }

    const db = getDb();
    const user = (await db
      .prepare("SELECT * FROM users WHERE email = ?")
      .get(parsed.data.email)) as
      | {
          id: string;
          email: string;
          reset_token: string | null;
          reset_expires_at: string | null;
        }
      | undefined;

    if (parsed.data.step === "request") {
      if (!user) {
        return ok({
          message:
            "If an account exists for that email, a reset OTP has been sent.",
        });
      }
      const otp = String(crypto.randomInt(100000, 999999));
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      await db.prepare(
        "UPDATE users SET reset_token = ?, reset_expires_at = ?, updated_at = datetime('now') WHERE id = ?"
      ).run(otp, expiresAt, user.id);

      await queueNotification({
        userId: user.id,
        channel: "email",
        recipient: user.email,
        subject: "Password Reset OTP",
        body: `Your password reset OTP is ${otp}. Valid for 10 minutes.`,
      });

      return ok({
        devOtp: otp,
        message: "Password reset OTP sent.",
      });
    }

    if (!user || !parsed.data.otp || user.reset_token !== parsed.data.otp) {
      return fail("Invalid or expired reset OTP.", 400);
    }
    if (
      user.reset_expires_at &&
      new Date(user.reset_expires_at).getTime() < Date.now()
    ) {
      return fail("Reset OTP has expired.", 400);
    }
    if (!parsed.data.newPassword) {
      return fail("New password is required.", 400);
    }
    const pwErr = validatePasswordStrength(parsed.data.newPassword);
    if (pwErr) return fail(pwErr, 400);

    const newHash = hashPassword(parsed.data.newPassword);
    await db.prepare(
      `UPDATE users
       SET password_hash = ?, reset_token = NULL, reset_expires_at = NULL,
           failed_login_attempts = 0, lockout_until = NULL, updated_at = datetime('now')
       WHERE id = ?`
    ).run(newHash, user.id);

    return ok({ message: "Password updated. You can now sign in." });
  } catch (err) {
    console.error("Forgot password error:", err);
    return fail("Unable to process password reset.", 500);
  }
}
