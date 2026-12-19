import fs from "node:fs";
import path from "node:path";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { getCurrentAdmin } from "@/lib/auth";
import { isCloudinaryConfigured } from "@/lib/cloudinary";

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return fail("Admin access required.", 403);
  }

  const checkedAt = new Date().toISOString();
  const db = getDb();

  // 1. Actual database connectivity check
  let dbStatus: "healthy" | "critical" = "healthy";
  let dbMessage = db.isPostgres ? "PostgreSQL connected" : "SQLite connected";
  try {
    await db.prepare("SELECT 1 as ok").get();
  } catch (err) {
    dbStatus = "critical";
    dbMessage = err instanceof Error ? err.message : "Database unreachable";
  }

  // 2. Redis configuration check (never expose REDIS_URL)
  const redisConfigured = Boolean(process.env.REDIS_URL);

  // 3. Storage check (never expose Cloudinary API key/secret)
  const cloudinaryConfigured = isCloudinaryConfigured();
  const uploadDir = process.env.UPLOAD_DIR || "./public/uploads";
  const resolvedUploadDir = path.resolve(uploadDir);
  const localDirExists = fs.existsSync(resolvedUploadDir);

  let localFileCount = 0;
  let localBytes = 0;
  if (localDirExists) {
    try {
      const scan = (dir: string) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) scan(full);
          else {
            localFileCount++;
            localBytes += fs.statSync(full).size;
          }
        }
      };
      scan(resolvedUploadDir);
    } catch {
      // Ignore permission errors
    }
  }

  // 4. Email configuration check (never expose SMTP passwords)
  const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_PORT);

  return ok({
    checkedAt,
    general: {
      platformName: "MenuPulse",
      defaultLanguage: "en",
      defaultCurrency: "INR",
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      platformUrl: process.env.APP_BASE_URL || "http://localhost:3000",
      maintenanceMode: false,
    },
    email: {
      provider: smtpConfigured ? "SMTP" : "Database Queue (Mocked)",
      host: process.env.SMTP_HOST || "Not configured",
      port: process.env.SMTP_PORT || "—",
      senderName: "MenuPulse",
      senderEmail: process.env.SMTP_FROM || "noreply@menupulse.app",
      configured: smtpConfigured,
    },
    storage: {
      provider: cloudinaryConfigured ? "Cloudinary" : "Local Filesystem",
      cloudinaryConfigured,
      cloudinaryFolder: cloudinaryConfigured ? (process.env.CLOUDINARY_FOLDER || "qr-digital-menu") : null,
      localUploadDir: uploadDir,
      localFileCount,
      localSizeMb: Number((localBytes / (1024 * 1024)).toFixed(2)),
    },
    health: [
      {
        name: "Application Status",
        status: "healthy",
        detail: `Node.js ${process.version} running`,
      },
      {
        name: "Database Connection",
        status: dbStatus,
        detail: dbMessage,
      },
      {
        name: "Redis Connection",
        status: redisConfigured ? "warning" : "warning",
        detail: redisConfigured ? "REDIS_URL configured (ping not wired)" : "Not configured",
      },
      {
        name: "Storage Connection",
        status: cloudinaryConfigured || localDirExists ? "healthy" : "warning",
        detail: cloudinaryConfigured
          ? "Cloudinary credentials configured"
          : localDirExists
            ? `Local directory ready (${localFileCount} files)`
            : "Local upload directory not created yet",
      },
      {
        name: "API Health",
        status: dbStatus === "healthy" ? "healthy" : "warning",
        detail: dbStatus === "healthy" ? "Admin APIs responding" : "Degraded due to database error",
      },
      {
        name: "Email Delivery",
        status: smtpConfigured ? "healthy" : "warning",
        detail: smtpConfigured ? "SMTP configured" : "Notifications queued in DB only (mocked)",
      },
    ],
  });
}
