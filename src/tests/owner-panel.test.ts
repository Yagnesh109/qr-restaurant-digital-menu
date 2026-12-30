import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getDb, resetDbForTests } from "@/db";
import { ensureSeeded, resetSeedFlagForTests } from "@/db/seed";
import { assertRestaurantOwnership } from "@/lib/auth";
import { ensureOwnerExtensions } from "@/lib/owner-db";
import { generateQrPdf, renderQrBuffers } from "@/lib/qr";

describe("Owner Panel Extensions & Tenant Isolation", () => {
  beforeEach(async () => {
    delete process.env.DATABASE_URL;
    process.env.DATABASE_PATH = ":memory:";
    resetDbForTests();
    resetSeedFlagForTests();
    await ensureSeeded();
    await ensureOwnerExtensions();
  });

  afterEach(() => {
    resetDbForTests();
  });

  it("adds restaurant_tables and owner extension columns idempotently", async () => {
    const db = getDb();
    // Call twice to prove idempotency
    await ensureOwnerExtensions();

    const owner = (await db
      .prepare("SELECT id FROM users WHERE email = ?")
      .get("anita@cafe.local")) as { id: string };
    const rest = (await db
      .prepare("SELECT id FROM restaurants WHERE owner_id = ? LIMIT 1")
      .get(owner.id)) as { id: string };

    await db
      .prepare(
        "INSERT INTO restaurant_tables (id, restaurant_id, table_label, capacity, zone) VALUES (?, ?, ?, ?, ?)"
      )
      .run("tbl-test-1", rest.id, "T1", 4, "Indoor");

    const row = (await db
      .prepare("SELECT table_label, capacity, zone FROM restaurant_tables WHERE id = ?")
      .get("tbl-test-1")) as { table_label: string; capacity: number; zone: string };
    expect(row.table_label).toBe("T1");
    expect(row.capacity).toBe(4);
    expect(row.zone).toBe("Indoor");
  });

  it("enforces cross-tenant isolation between different owners", async () => {
    const db = getDb();
    const ownerA = (await db
      .prepare("SELECT id FROM users WHERE email = ?")
      .get("anita@cafe.local")) as { id: string };
    const ownerB = (await db
      .prepare("SELECT id FROM users WHERE email = ?")
      .get("rahul@hotel.local")) as { id: string };
    const restA = (await db
      .prepare("SELECT id FROM restaurants WHERE owner_id = ? LIMIT 1")
      .get(ownerA.id)) as { id: string };

    const allowed = await assertRestaurantOwnership(restA.id, ownerA.id);
    const denied = await assertRestaurantOwnership(restA.id, ownerB.id);

    expect(allowed?.id).toBe(restA.id);
    expect(denied).toBeNull();
  });

  it("enforces unique table labels within the same restaurant", async () => {
    const db = getDb();
    const rest = (await db
      .prepare("SELECT id FROM restaurants LIMIT 1")
      .get()) as { id: string };

    await db
      .prepare(
        "INSERT INTO restaurant_tables (id, restaurant_id, table_label, capacity) VALUES (?, ?, ?, ?)"
      )
      .run("tbl-u1", rest.id, "PATIO-1", 4);

    await expect(
      db
        .prepare(
          "INSERT INTO restaurant_tables (id, restaurant_id, table_label, capacity) VALUES (?, ?, ?, ?)"
        )
        .run("tbl-u2", rest.id, "PATIO-1", 6)
    ).rejects.toThrow();
  });

  it("generates printable multi-QR sheet PDF bytes", async () => {
    const { pngBuffer } = await renderQrBuffers("https://example.com/m/demo?table=T1");
    const pdfBytes = await generateQrPdf({
      layout: "sheet",
      items: [
        {
          restaurantName: "Demo Cafe",
          menuName: "All Day Menu",
          tableLabel: "T1",
          targetUrl: "https://example.com/m/demo?table=T1",
          pngBuffer,
        },
        {
          restaurantName: "Demo Cafe",
          menuName: "All Day Menu",
          tableLabel: "T2",
          targetUrl: "https://example.com/m/demo?table=T2",
          pngBuffer,
        },
      ],
    });
    expect(pdfBytes.byteLength).toBeGreaterThan(500);
    const header = Buffer.from(pdfBytes.slice(0, 5)).toString("ascii");
    expect(header).toBe("%PDF-");
  });
});
