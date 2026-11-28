import type { CurrencyCode } from "@/types/menu";

const CURRENCY_META: Record<
  CurrencyCode,
  { symbol: string; locale: string; label: string }
> = {
  INR: { symbol: "₹", locale: "en-IN", label: "Indian Rupee (INR)" },
  USD: { symbol: "$", locale: "en-US", label: "US Dollar (USD)" },
  EUR: { symbol: "€", locale: "en-IE", label: "Euro (EUR)" },
  GBP: { symbol: "£", locale: "en-GB", label: "British Pound (GBP)" },
  AED: { symbol: "AED ", locale: "en-AE", label: "UAE Dirham (AED)" },
};

export const SUPPORTED_CURRENCIES = Object.entries(CURRENCY_META).map(
  ([code, meta]) => ({
    code: code as CurrencyCode,
    ...meta,
  })
);

/**
 * Formats integer price stored in smallest currency unit (e.g. 24950 paise -> ₹249.50).
 */
export function formatPrice(
  amountInSmallestUnit: number,
  currency: CurrencyCode = "INR"
): string {
  const safeAmount = Number.isFinite(amountInSmallestUnit)
    ? amountInSmallestUnit
    : 0;
  const major = safeAmount / 100;
  const meta = CURRENCY_META[currency] || CURRENCY_META.INR;

  try {
    return new Intl.NumberFormat(meta.locale, {
      style: "currency",
      currency,
      minimumFractionDigits: safeAmount % 100 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(major);
  } catch {
    return `${meta.symbol}${major.toFixed(2)}`;
  }
}

/**
 * Parses a decimal string or number (e.g. "249.50") into integer smallest unit (24950).
 */
export function parsePriceToSmallestUnit(raw: string | number): number | null {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || raw < 0) return null;
    return Math.round(raw * 100);
  }
  const cleaned = raw.replace(/[₹$€£,\s]/g, "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    return null;
  }
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.round(parsed * 100);
}
