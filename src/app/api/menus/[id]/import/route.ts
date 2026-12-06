import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { getDb } from "@/db";
import { ok, fail } from "@/lib/api-response";
import { assertMenuOwnership, getCurrentUser } from "@/lib/auth";
import { syncPublishedMenuIfLive } from "@/lib/menu-service";
import {
  parseAndValidateImportFile,
  type ParsedImportRow,
} from "@/lib/bulk-import";
import { MAX_IMPORT_BYTES } from "@/lib/validation";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);
  const { id } = await params;

  const owned = await assertMenuOwnership(id, user.id);
  if (!owned) return fail("Menu not found.", 404);

  const contentType = req.headers.get("content-type") || "";
  const db = getDb();

  // Confirm step: apply validated rows into draft menu (FR-BU-04)
  if (contentType.includes("application/json")) {
    const body = (await req.json()) as {
      mode?: "append" | "replace";
      rows?: ParsedImportRow[];
    };

    const mode = body.mode === "replace" ? "replace" : "append";
    const rows = Array.isArray(body.rows) ? body.rows : [];
    if (rows.length === 0) {
      return fail("No valid rows provided to import.", 400);
    }

    if (mode === "replace") {
      await db.prepare("DELETE FROM categories WHERE menu_id = ?").run(owned.menu.id);
    }

    const existingCats = (await db
      .prepare("SELECT id, name, sort_order FROM categories WHERE menu_id = ?")
      .all(owned.menu.id)) as Array<{
      id: string;
      name: string;
      sort_order: number;
    }>;

    const catMap = new Map<string, string>();
    let nextCatOrder = 0;
    for (const c of existingCats) {
      catMap.set(c.name.trim().toLowerCase(), c.id);
      if (c.sort_order >= nextCatOrder) nextCatOrder = c.sort_order + 1;
    }

    const insertCat = db.prepare(
      "INSERT INTO categories (id, menu_id, name, sort_order) VALUES (?, ?, ?, ?)"
    );

    const insertItem = db.prepare(`
      INSERT INTO items (
        id, category_id, name, description, price, image_url, is_veg, is_available, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const itemCountPerCat = new Map<string, number>();
    let importedCount = 0;

    for (const row of rows) {
      const catKey = row.category.trim().toLowerCase();
      let catId = catMap.get(catKey);
      if (!catId) {
        catId = crypto.randomUUID();
        await insertCat.run(catId, owned.menu.id, row.category.trim(), nextCatOrder++);
        catMap.set(catKey, catId);
      }

      const currentCount =
        itemCountPerCat.get(catId) ??
        Number(
          ((
            await db
              .prepare("SELECT COUNT(*) as c FROM items WHERE category_id = ?")
              .get(catId)
          ) as { c: number | string } | undefined)?.c ?? 0
        );

      await insertItem.run(
        crypto.randomUUID(),
        catId,
        row.itemName,
        row.description || "",
        row.pricePaise,
        row.imageUrl ?? null,
        Boolean(row.isVeg),
        Boolean(row.isAvailable),
        currentCount
      );

      itemCountPerCat.set(catId, currentCount + 1);
      importedCount++;
    }

    await syncPublishedMenuIfLive(owned.menu.id);

    return ok({
      importedCount,
      mode,
      message: `Imported ${importedCount} items into your draft menu.`,
    });
  }

  // Validate step: parse uploaded CSV or XLSX file (FR-BU-02, FR-BU-03)
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return fail("Please select a .csv or .xlsx file.", 400);
    }
    if (file.size > MAX_IMPORT_BYTES) {
      return fail("Import file exceeds the 2 MB limit.", 400);
    }

    const lower = file.name.toLowerCase();
    if (!lower.endsWith(".csv") && !lower.endsWith(".xlsx")) {
      return fail("Only .csv and .xlsx files are accepted.", 400);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await parseAndValidateImportFile(buffer, file.name);

    await db.prepare(`
      INSERT INTO import_jobs (id, restaurant_id, menu_id, filename, total_rows, valid_rows, error_rows, status, errors_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'validated', ?)
    `).run(
      crypto.randomUUID(),
      owned.restaurant.id,
      owned.menu.id,
      file.name,
      result.totalRows,
      result.validRows.length,
      result.errors.length,
      JSON.stringify(result.errors)
    );

    return ok(result);
  } catch (err) {
    console.error("Import validation error:", err);
    return fail("Unable to parse the uploaded spreadsheet.", 400);
  }
}
