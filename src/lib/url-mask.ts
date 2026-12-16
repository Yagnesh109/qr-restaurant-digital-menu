/**
 * Compact URL masking & shortening utility for dashboard routes.
 *
 * Encodes a route type ("r" for restaurant, "m" for menu, "o" for orders) and a UUID
 * into a 23-character URL-safe Base64 token XOR-obfuscated with a key,
 * so internal paths like `/dashboard/restaurants/<uuid>`,
 * `/dashboard/menus/<uuid>`, and `/dashboard/orders?restaurantId=<uuid>`
 * are hidden behind `/v/<token>`.
 */

export type MaskedRouteType = "r" | "m" | "o";

const TYPE_BYTE: Record<MaskedRouteType, number> = {
  r: 0x52,
  m: 0x4d,
  o: 0x4f,
};

const BYTE_TYPE: Record<number, MaskedRouteType> = {
  0x52: "r",
  0x4d: "m",
  0x4f: "o",
};

const MASK_SEED =
  process.env.NEXT_PUBLIC_URL_MASK_KEY || "MenuPulse-URL-Mask-Key-2026!";

function getKeyBytes(length: number): Uint8Array {
  const key = new Uint8Array(length);
  for (let i = 0; i < length; i++) {
    const c1 = MASK_SEED.charCodeAt(i % MASK_SEED.length);
    const c2 = MASK_SEED.charCodeAt((i * 7 + 3) % MASK_SEED.length);
    key[i] = (c1 ^ ((c2 + i * 31) & 0xff)) & 0xff;
  }
  return key;
}

function uuidToBytes(uuid: string): Uint8Array | null {
  const hex = uuid.replace(/-/g, "").toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(hex)) return null;
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 16; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function bytesToUuid(bytes: Uint8Array): string {
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(token: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(token)) return null;
  const padded = token.replace(/-/g, "+").replace(/_/g, "/") + "==".slice(0, (4 - (token.length % 4)) % 4);
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export function encodeMaskedTarget(type: MaskedRouteType, uuid: string): string {
  const uuidBytes = uuidToBytes(uuid);
  if (!uuidBytes) {
    // Fallback for non-UUID IDs: simple obfuscated base64url
    const raw = new TextEncoder().encode(`${type}:${uuid}`);
    const key = getKeyBytes(raw.length);
    const masked = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) masked[i] = raw[i] ^ key[i];
    return toBase64Url(masked);
  }

  // 17 bytes: [typeByte, ...16 uuidBytes]
  const payload = new Uint8Array(17);
  payload[0] = TYPE_BYTE[type];
  payload.set(uuidBytes, 1);

  const key = getKeyBytes(17);
  const masked = new Uint8Array(17);
  for (let i = 0; i < 17; i++) {
    masked[i] = payload[i] ^ key[i];
  }
  return toBase64Url(masked);
}

export function decodeMaskedTarget(
  token: string
): { type: MaskedRouteType; id: string } | null {
  const masked = fromBase64Url(token);
  if (!masked || masked.length === 0) return null;

  const key = getKeyBytes(masked.length);
  const payload = new Uint8Array(masked.length);
  for (let i = 0; i < masked.length; i++) {
    payload[i] = masked[i] ^ key[i];
  }

  if (payload.length === 17) {
    const type = BYTE_TYPE[payload[0]];
    if (type) {
      return { type, id: bytesToUuid(payload.slice(1)) };
    }
  }

  // Fallback for non-UUID IDs
  try {
    const text = new TextDecoder().decode(payload);
    if (text.startsWith("r:") || text.startsWith("m:") || text.startsWith("o:")) {
      const type = text[0] as MaskedRouteType;
      const id = text.slice(2);
      if (id && !id.includes("/") && !id.includes("..")) {
        return { type, id };
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function restaurantUrl(id: string): string {
  return `/v/${encodeMaskedTarget("r", id)}`;
}

export function menuUrl(id: string, query?: string): string {
  const base = `/v/${encodeMaskedTarget("m", id)}`;
  return query ? `${base}${query.startsWith("?") ? query : `?${query}`}` : base;
}

export function ordersUrl(restaurantId: string): string {
  return `/v/${encodeMaskedTarget("o", restaurantId)}`;
}
