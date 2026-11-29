if (typeof process.loadEnvFile === "function") {
  try {
    process.loadEnvFile();
  } catch {
    // .env may not exist if vars are injected directly
  }
}

import fs from "node:fs";
import path from "node:path";
import { getDb } from "@/db";
import {
  getLocalUploadRoot,
  isCloudinaryConfigured,
  uploadLocalFileToCloudinary,
} from "@/lib/cloudinary";

function collectFilesRecursive(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectFilesRecursive(fullPath));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }

  return files;
}

function pruneEmptySubdirs(dir: string, isRoot = true): void {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      pruneEmptySubdirs(path.join(dir, entry.name), false);
    }
  }
  if (!isRoot && fs.readdirSync(dir).length === 0) {
    fs.rmdirSync(dir);
  }
}

function replaceUrlsInJson(
  input: unknown,
  urlMap: Map<string, string>
): { value: unknown; changed: boolean } {
  if (typeof input === "string") {
    const mapped = urlMap.get(input);
    if (mapped && mapped !== input) {
      return { value: mapped, changed: true };
    }
    return { value: input, changed: false };
  }

  if (Array.isArray(input)) {
    let anyChanged = false;
    const next = input.map((item) => {
      const res = replaceUrlsInJson(item, urlMap);
      if (res.changed) anyChanged = true;
      return res.value;
    });
    return { value: anyChanged ? next : input, changed: anyChanged };
  }

  if (input && typeof input === "object") {
    let anyChanged = false;
    const record = input as Record<string, unknown>;
    const next: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(record)) {
      const res = replaceUrlsInJson(val, urlMap);
      if (res.changed) anyChanged = true;
      next[key] = res.value;
    }
    return { value: anyChanged ? next : input, changed: anyChanged };
  }

  return { value: input, changed: false };
}

function parseJsonColumn(raw: unknown): unknown {
  if (typeof raw !== "string") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const dryRun = args.has("--dry-run");
  const deleteLocal = args.has("--delete-local");

  const uploadRoot = getLocalUploadRoot();
  const files = collectFilesRecursive(uploadRoot);

  console.log(`Local uploads directory: ${uploadRoot}`);
  console.log(`Found ${files.length} local file(s).`);

  if (files.length === 0) {
    console.log("Nothing to upload.");
    return;
  }

  const configured = isCloudinaryConfigured();
  if (!configured && !dryRun) {
    console.error(
      "\nCloudinary credentials are not configured yet.\n" +
        "Please add your real Cloudinary keys in .env:\n" +
        "  CLOUDINARY_CLOUD_NAME=...\n" +
        "  CLOUDINARY_API_KEY=...\n" +
        "  CLOUDINARY_API_SECRET=...\n" +
        "(or CLOUDINARY_URL=cloudinary://api_key:api_secret@cloud_name)\n" +
        "\nTip: You can preview what will be migrated with:\n" +
        "  npm run uploads:cloudinary -- --dry-run"
    );
    process.exit(1);
  }

  if (dryRun) {
    console.log("[DRY RUN] No files will be uploaded and database will not be modified.\n");
  }

  const urlMap = new Map<string, string>();
  const uploadedLocalFiles: string[] = [];

  for (const filePath of files) {
    const relFromRoot = path
      .relative(uploadRoot, filePath)
      .split(path.sep)
      .join("/");
    const relativeWebPath = `/uploads/${relFromRoot}`;

    if (dryRun) {
      const parsed = path.parse(relFromRoot);
      const ext = parsed.ext.replace(/^\./, "").toLowerCase();
      const subDir = parsed.dir && parsed.dir !== "." ? `${parsed.dir}/` : "";
      const previewName = ext ? `${parsed.name}-${ext}.${ext}` : parsed.base;
      const simulatedUrl = `https://res.cloudinary.com/<cloud-name>/image/upload/qr-digital-menu/${subDir}${previewName}`;
      urlMap.set(relativeWebPath, simulatedUrl);
      console.log(`  [would upload] ${relativeWebPath} -> ${simulatedUrl}`);
      continue;
    }

    const uploaded = await uploadLocalFileToCloudinary(filePath, {
      uploadRoot,
      overwrite: true,
    });
    urlMap.set(uploaded.relativeWebPath, uploaded.secureUrl);
    uploadedLocalFiles.push(filePath);
    console.log(`  [uploaded] ${uploaded.relativeWebPath} -> ${uploaded.secureUrl}`);
  }

  const db = getDb();
  let updatedRestaurants = 0;
  let updatedItems = 0;
  let updatedQrCodes = 0;
  let updatedThemes = 0;
  let updatedTemplates = 0;
  let updatedMenus = 0;

  // 1. Update restaurants.logo_url
  const restaurants = (await db
    .prepare("SELECT id, logo_url FROM restaurants WHERE logo_url IS NOT NULL")
    .all()) as Array<{ id: string; logo_url: string }>;

  for (const row of restaurants) {
    const mapped = urlMap.get(row.logo_url);
    if (mapped && mapped !== row.logo_url) {
      updatedRestaurants++;
      if (!dryRun) {
        await db
          .prepare("UPDATE restaurants SET logo_url = ?, updated_at = datetime('now') WHERE id = ?")
          .run(mapped, row.id);
      }
    }
  }

  // 2. Update items.image_url
  const items = (await db
    .prepare("SELECT id, image_url FROM items WHERE image_url IS NOT NULL")
    .all()) as Array<{ id: string; image_url: string }>;

  for (const row of items) {
    const mapped = urlMap.get(row.image_url);
    if (mapped && mapped !== row.image_url) {
      updatedItems++;
      if (!dryRun) {
        await db
          .prepare("UPDATE items SET image_url = ? WHERE id = ?")
          .run(mapped, row.id);
      }
    }
  }

  // 3. Update qr_codes.png_url and qr_codes.svg_url
  const qrCodes = (await db
    .prepare("SELECT id, png_url, svg_url FROM qr_codes")
    .all()) as Array<{
    id: string;
    png_url: string | null;
    svg_url: string | null;
  }>;

  for (const row of qrCodes) {
    const nextPng =
      (row.png_url ? urlMap.get(row.png_url) : undefined) ??
      (!row.png_url ? urlMap.get(`/uploads/qr/${row.id}.png`) : undefined) ??
      row.png_url;

    const nextSvg =
      (row.svg_url ? urlMap.get(row.svg_url) : undefined) ??
      (!row.svg_url ? urlMap.get(`/uploads/qr/${row.id}.svg`) : undefined) ??
      row.svg_url;

    if (nextPng !== row.png_url || nextSvg !== row.svg_url) {
      updatedQrCodes++;
      if (!dryRun) {
        await db
          .prepare("UPDATE qr_codes SET png_url = ?, svg_url = ? WHERE id = ?")
          .run(nextPng, nextSvg, row.id);
      }
    }
  }

  // 4. Update themes.settings (coverImage, etc.)
  const themes = (await db
    .prepare("SELECT id, settings FROM themes")
    .all()) as Array<{ id: string; settings: unknown }>;

  for (const row of themes) {
    const parsed = parseJsonColumn(row.settings);
    const res = replaceUrlsInJson(parsed, urlMap);
    if (res.changed) {
      updatedThemes++;
      if (!dryRun) {
        await db
          .prepare("UPDATE themes SET settings = ?, updated_at = datetime('now') WHERE id = ?")
          .run(JSON.stringify(res.value), row.id);
      }
    }
  }

  // 5. Update templates.default_theme_settings
  const templates = (await db
    .prepare("SELECT id, default_theme_settings FROM templates")
    .all()) as Array<{ id: string; default_theme_settings: unknown }>;

  for (const row of templates) {
    const parsed = parseJsonColumn(row.default_theme_settings);
    const res = replaceUrlsInJson(parsed, urlMap);
    if (res.changed) {
      updatedTemplates++;
      if (!dryRun) {
        await db
          .prepare("UPDATE templates SET default_theme_settings = ? WHERE id = ?")
          .run(JSON.stringify(res.value), row.id);
      }
    }
  }

  // 6. Update menus.published_snapshot
  const menus = (await db
    .prepare("SELECT id, published_snapshot FROM menus WHERE published_snapshot IS NOT NULL")
    .all()) as Array<{ id: string; published_snapshot: unknown }>;

  for (const row of menus) {
    const parsed = parseJsonColumn(row.published_snapshot);
    const res = replaceUrlsInJson(parsed, urlMap);
    if (res.changed) {
      updatedMenus++;
      if (!dryRun) {
        await db
          .prepare("UPDATE menus SET published_snapshot = ?, updated_at = datetime('now') WHERE id = ?")
          .run(JSON.stringify(res.value), row.id);
      }
    }
  }

  if (deleteLocal && !dryRun && uploadedLocalFiles.length > 0) {
    for (const filePath of uploadedLocalFiles) {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    pruneEmptySubdirs(uploadRoot, true);
    console.log(`\nRemoved ${uploadedLocalFiles.length} local file(s) from ${uploadRoot}.`);
  }

  console.log("\nMigration Summary:");
  console.log(`  Files processed: ${urlMap.size}`);
  console.log(`  Restaurants updated: ${updatedRestaurants}`);
  console.log(`  Items updated: ${updatedItems}`);
  console.log(`  QR codes updated: ${updatedQrCodes}`);
  console.log(`  Themes updated: ${updatedThemes}`);
  console.log(`  Templates updated: ${updatedTemplates}`);
  console.log(`  Published menus updated: ${updatedMenus}`);

  await db.close();
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Cloudinary migration failed:", err);
    process.exit(1);
  });
