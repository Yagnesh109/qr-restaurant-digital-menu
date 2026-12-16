import { describe, expect, it } from "vitest";
import {
  decodeMaskedTarget,
  encodeMaskedTarget,
  menuUrl,
  ordersUrl,
  restaurantUrl,
} from "@/lib/url-mask";

describe("url-mask", () => {
  const sampleUuid = "cbb1f991-f697-4e65-85c5-2bb17f33abe0";

  it("encodes and decodes restaurant UUIDs into a 23-char URL-safe token", () => {
    const token = encodeMaskedTarget("r", sampleUuid);
    expect(token).toHaveLength(23);
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(token).not.toContain("cbb1f991");
    expect(decodeMaskedTarget(token)).toEqual({ type: "r", id: sampleUuid });
    expect(restaurantUrl(sampleUuid)).toBe(`/v/${token}`);
  });

  it("encodes and decodes menu UUIDs with optional query string", () => {
    const token = encodeMaskedTarget("m", sampleUuid);
    expect(token).toHaveLength(23);
    expect(decodeMaskedTarget(token)).toEqual({ type: "m", id: sampleUuid });
    expect(menuUrl(sampleUuid, "?tab=import")).toBe(`/v/${token}?tab=import`);
  });

  it("encodes and decodes restaurant order UUIDs", () => {
    const token = encodeMaskedTarget("o", sampleUuid);
    expect(token).toHaveLength(23);
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeMaskedTarget(token)).toEqual({ type: "o", id: sampleUuid });
    expect(ordersUrl(sampleUuid)).toBe(`/v/${token}`);
  });

  it("rejects invalid tokens", () => {
    expect(decodeMaskedTarget("")).toBeNull();
    expect(decodeMaskedTarget("invalid$token")).toBeNull();
  });
});
