import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { ok, fail } from "@/lib/api-response";
import { getCurrentUser } from "@/lib/auth";
import { queueNotification } from "@/lib/notifications";

const verifySchema = z.object({
  action: z.enum(["verify", "resend"]).default("verify"),
  email: z.string().trim().email().toLowerCase().optional(),
  otp: z.string().trim().optional(),
});

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return fail("Invalid verification request.", 400);
    }

    const currentUser = await getCurrentUser();
    const targetEmail = parsed.data.email || currentUser?.email;
    if (!targetEmail) {
      return fail("Email or active session is required.", 401);
    }

    const db = getDb();
    const user = (await db
      .prepare("SELECT * FROM users WHERE email = ?")
      .get(targetEmail)) as
      | {
          id: string;
          email: string;
          phone: string;
          verified: number | boolean;
          otp_code: string | null;
          otp_expires_at: string | null;
        }
      | undefined;

    if (!user) return fail("User not found.", 404);

    if (parsed.data.action === "resend") {
      const otpCode = String(crypto.randomInt(100000, 999999));
      const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      await db.prepare(
        "UPDATE users SET otp_code = ?, otp_expires_at = ?, updated_at = datetime('now') WHERE id = ?"
      ).run(otpCode, otpExpiresAt, user.id);

      await queueNotification({
        userId: user.id,
        channel: "sms",
        recipient: user.phone,
        subject: "Verification OTP resent",
        body: `Your new verification OTP is ${otpCode} (valid 10 minutes).`,
      });

      return ok({
        devOtp: otpCode,
        message: "A fresh 6-digit OTP has been sent.",
      });
    }

    if (user.verified) {
      return ok({ verified: true, message: "Account is already verified." });
    }

    const otp = parsed.data.otp?.trim();
    if (!otp || !user.otp_code || otp !== user.otp_code) {
      return fail("Invalid verification OTP. Please check and try again.", 400);
    }

    if (
      user.otp_expires_at &&
      new Date(user.otp_expires_at).getTime() < Date.now()
    ) {
      return fail(
        "This OTP has expired. Please request a new verification code.",
        400
      );
    }

    await db.prepare(
      "UPDATE users SET verified = TRUE, otp_code = NULL, otp_expires_at = NULL, updated_at = datetime('now') WHERE id = ?"
    ).run(user.id);

    return ok({
      verified: true,
      message: "Account verified successfully. You can now create your restaurant.",
    });
  } catch (err) {
    console.error("Verify error:", err);
    return fail("Verification failed.", 500);
  }
}
