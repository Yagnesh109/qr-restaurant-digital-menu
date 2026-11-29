import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { ok, fail } from "@/lib/api-response";
import { hashPassword, setAuthCookies } from "@/lib/auth";
import { queueNotification } from "@/lib/notifications";
import { validatePasswordStrength } from "@/lib/validation";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters."),
  email: z.string().trim().email("Valid email is required.").toLowerCase(),
  phone: z.string().trim().min(7, "Valid phone number is required."),
  password: z.string(),
});

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message || "Invalid input.", 400);
    }

    const { name, email, phone, password } = parsed.data;
    const pwErr = validatePasswordStrength(password);
    if (pwErr) return fail(pwErr, 400);

    const db = getDb();
    const existing = (await db
      .prepare("SELECT id FROM users WHERE email = ?")
      .get(email)) as { id: string } | undefined;

    if (existing) {
      return fail("An account with this email already exists.", 409);
    }

    const userId = crypto.randomUUID();
    const otpCode = String(crypto.randomInt(100000, 999999));
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    const passwordHash = hashPassword(password);

    await db.prepare(`
      INSERT INTO users (id, name, email, phone, password_hash, role, verified, otp_code, otp_expires_at)
      VALUES (?, ?, ?, ?, ?, 'owner', FALSE, ?, ?)
    `).run(userId, name, email, phone, passwordHash, otpCode, otpExpiresAt);

    await queueNotification({
      userId,
      channel: "email",
      recipient: email,
      subject: "Verify your QR Digital Menu account",
      body: `Your verification OTP is ${otpCode}. It expires in 10 minutes.`,
    });

    await setAuthCookies({ id: userId, email, role: "owner", name });

    return ok(
      {
        user: { id: userId, name, email, phone, role: "owner", verified: false },
        devOtp: otpCode,
        message: "Account created. Enter the 6-digit OTP to verify your account.",
      },
      201
    );
  } catch (err) {
    console.error("Register error:", err);
    return fail("Unable to register account.", 500);
  }
}
