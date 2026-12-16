import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { ok, fail } from "@/lib/api-response";
import {
  isUserLockedOut,
  recordFailedLogin,
  resetLoginAttempts,
  setAuthCookies,
  verifyPassword,
} from "@/lib/auth";
import type { UserRecord } from "@/types/menu";

const loginSchema = z.object({
  email: z.string().trim().email("Valid email required.").toLowerCase(),
  password: z.string().min(1, "Password is required."),
  portal: z.enum(["owner", "admin"]).default("owner"),
});

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message || "Invalid credentials.", 400);
    }

    const { email, password, portal } = parsed.data;
    const db = getDb();
    const user = (await db
      .prepare("SELECT * FROM users WHERE email = ?")
      .get(email)) as UserRecord | undefined;

    if (!user) {
      return fail("Invalid email or password.", 401);
    }

    if (isUserLockedOut(user)) {
      return fail(
        "Too many failed login attempts. Account is temporarily locked for 10 minutes.",
        429
      );
    }

    if (!verifyPassword(password, user.password_hash)) {
      await recordFailedLogin(user.id, user.failed_login_attempts);
      return fail("Invalid email or password.", 401);
    }

    if (portal === "admin" && user.role !== "admin") {
      return fail("Access denied. Platform admin credentials required.", 403);
    }

    await resetLoginAttempts(user.id);
    await setAuthCookies(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        name: user.name,
      },
      portal
    );

    return ok({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        verified: Boolean(user.verified),
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return fail("Unable to sign in.", 500);
  }
}
