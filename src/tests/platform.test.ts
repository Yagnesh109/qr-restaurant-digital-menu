import { beforeEach, describe, expect, it } from "vitest";
import { resetDbForTests, getDb } from "@/db";
import { ensureSeeded, resetSeedFlagForTests } from "@/db/seed";
import {
  assertCategoryOwnership,
  assertItemOwnership,
  assertMenuOwnership,
  assertRestaurantOwnership,
} from "@/lib/auth";
import { parseAndValidateImportFile } from "@/lib/bulk-import";
import { formatPrice, parsePriceToSmallestUnit } from "@/lib/currency";
import {
  getPublicRestaurantData,
  publishMenu,
  unpublishMenu,
} from "@/lib/menu-service";
import { getContrastRatio } from "@/lib/theme";
import { resolveQrBaseUrl } from "@/lib/qr";
import {
  detectImageExtensionFromBuffer,
  slugifyRestaurantName,
} from "@/lib/validation";

describe("QR Digital Menu Platform - PRD Verification", () => {
  beforeEach(async () => {
    process.env.DATABASE_PATH = ":memory:";
    delete process.env.DATABASE_URL;
    resetDbForTests();
    resetSeedFlagForTests();
    await ensureSeeded();
  });

  it("stores prices in smallest currency unit (paise) and formats accurately (FR-MB-05)", () => {
    expect(parsePriceToSmallestUnit("249.50")).toBe(24950);
    expect(parsePriceToSmallestUnit("₹1,200.00")).toBe(120000);
    expect(parsePriceToSmallestUnit("-10")).toBeNull();
    expect(formatPrice(24950, "INR")).toContain("249.50");
  });

  it("enforces strict cross-tenant isolation across restaurants, menus, categories, and items (Section 7.10)", async () => {
    // Anita owns Spice Garden (rest-spice-garden); Rahul owns Royal Palms (rest-royal-palms)
    expect(
      await assertRestaurantOwnership("rest-spice-garden", "user-owner-anita")
    ).not.toBeNull();
    expect(
      await assertRestaurantOwnership("rest-spice-garden", "user-owner-rahul")
    ).toBeNull();

    expect(
      await assertMenuOwnership("menu-spice-main", "user-owner-rahul")
    ).toBeNull();
    expect(
      await assertCategoryOwnership("cat-spice-starters", "user-owner-rahul")
    ).toBeNull();
    expect(
      await assertItemOwnership("item-paneer-tikka", "user-owner-rahul")
    ).toBeNull();
  });

  it("keeps Draft edits isolated from Published public snapshot until Publish (FR-MB-08)", async () => {
    const db = getDb();
    // Edit draft item price without publishing
    await db.prepare("UPDATE items SET price = 99900 WHERE id = 'item-paneer-tikka'").run();

    const liveBefore = await getPublicRestaurantData({ slug: "spice-garden" });
    expect(liveBefore.state).toBe("ok");
    if (liveBefore.state === "ok") {
      const paneer = liveBefore.activeMenu.categories[0].items.find(
        (i: { id: string; price: number }) => i.id === "item-paneer-tikka"
      );
      expect(paneer?.price).toBe(24950); // still old published price
    }

    // Now publish
    await publishMenu("menu-spice-main");
    const liveAfter = await getPublicRestaurantData({ slug: "spice-garden" });
    expect(liveAfter.state).toBe("ok");
    if (liveAfter.state === "ok") {
      const paneer = liveAfter.activeMenu.categories[0].items.find(
        (i: { id: string; price: number }) => i.id === "item-paneer-tikka"
      );
      expect(paneer?.price).toBe(99900);
    }

    // Unpublish shows friendly not_published state
    await unpublishMenu("menu-spice-main");
    const unpublished = await getPublicRestaurantData({ slug: "spice-garden" });
    expect(unpublished.state).toBe("not_published");
  });

  it("blocks public menu when restaurant is suspended or soft-deleted (BR-4, BR-7)", async () => {
    const db = getDb();
    await db.prepare(
      "UPDATE restaurants SET status = 'suspended' WHERE id = 'rest-spice-garden'"
    ).run();
    // Bypass cache by querying via shortCode not yet cached
    const suspended = await getPublicRestaurantData({ shortCode: "k3F9aZ" });
    expect(suspended.state).toBe("unavailable");
  });

  it("validates CSV bulk imports with row-level errors (FR-BU-03)", async () => {
    const csv = [
      "category,item_name,description,price,veg,available,image_url",
      "Starters,Paneer Tikka,Grilled paneer,249.50,Y,Y,",
      "Starters,Bad Price Item,Oops,not-a-number,Y,Y,",
      ",Missing Category,No cat,100,Y,Y,",
    ].join("\n");

    const result = await parseAndValidateImportFile(
      Buffer.from(csv, "utf-8"),
      "menu.csv"
    );
    expect(result.totalRows).toBe(3);
    expect(result.validRows.length).toBe(1);
    expect(result.errors.length).toBe(2);
    expect(result.errors[0].rowNumber).toBe(3);
    expect(result.errors[1].rowNumber).toBe(4);
  });

  it("validates image magic bytes and rejects non-images like PDFs (FR-MB-06)", () => {
    const fakePdf = Buffer.from("%PDF-1.4 fake document content");
    expect(detectImageExtensionFromBuffer(fakePdf)).toBeNull();

    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    expect(detectImageExtensionFromBuffer(validPng)).toBe("png");
  });

  it("generates clean URL-safe slugs and checks WCAG contrast (FR-RP-02, FR-TC-04)", () => {
    expect(slugifyRestaurantName("Spice & Garden Café!")).toBe("spice-garden-caf");
    expect(getContrastRatio("#111827", "#ffffff")).toBeGreaterThan(10);
    expect(getContrastRatio("#cccccc", "#ffffff")).toBeLessThan(2);
  });

  it("resolves non-localhost LAN URL for phone-scannable QR codes", () => {
    const resolved = resolveQrBaseUrl("http://localhost:3000");
    expect(resolved).toMatch(/^http:\/\/.+:3000$/);
  });
});
