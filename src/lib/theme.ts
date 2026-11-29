import type { ThemeSettings } from "@/types/menu";

export const CURATED_FONTS: Array<{
  id: ThemeSettings["fontFamily"];
  label: string;
  sample: string;
}> = [
  { id: "sans", label: "Modern Sans (Inter / System)", sample: "Clean & Crisp" },
  { id: "serif", label: "Editorial Serif (Georgia)", sample: "Classic Dining" },
  { id: "display", label: "Bold Display", sample: "Expressive Cafe" },
];

export const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  mode: "light",
  layout: "cards",
  primaryColor: "#ea580c",
  secondaryColor: "#fb923c",
  backgroundColor: "#fffaf5",
  textColor: "#1c1917",
  fontFamily: "sans",
  coverImage: "",
  aboutText: "Freshly prepared daily with seasonal ingredients.",
  hoursText: "Open Daily · 11:00 AM – 11:00 PM",
  showLogo: true,
  showVegFilter: true,
  sections: [
    { id: "sec-hero", type: "hero", enabled: true, title: "Welcome" },
    { id: "sec-featured", type: "featured", enabled: true, title: "Chef's Picks" },
    { id: "sec-menu", type: "menu", enabled: true, title: "Menu" },
    { id: "sec-about", type: "about", enabled: true, title: "Our Story" },
    { id: "sec-contact", type: "contact", enabled: true, title: "Visit & Hours" },
  ],
};

export function parseThemeSettings(
  raw: string | Partial<ThemeSettings> | null | undefined
): ThemeSettings {
  if (!raw) return { ...DEFAULT_THEME_SETTINGS };
  try {
    const parsed =
      typeof raw === "string"
        ? (JSON.parse(raw) as Partial<ThemeSettings>)
        : raw;
    return {
      ...DEFAULT_THEME_SETTINGS,
      ...parsed,
      sections:
        Array.isArray(parsed.sections) && parsed.sections.length > 0
          ? parsed.sections
          : DEFAULT_THEME_SETTINGS.sections,
    };
  } catch {
    return { ...DEFAULT_THEME_SETTINGS };
  }
}

function hexToRgb(hex: string): [number, number, number] | null {
  const normalized = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return null;
  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  return [r, g, b];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const transform = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * transform(r) + 0.7152 * transform(g) + 0.0722 * transform(b);
}

/**
 * Calculates WCAG contrast ratio between two hex colors (FR-TC-04).
 */
export function getContrastRatio(hex1: string, hex2: string): number {
  const rgb1 = hexToRgb(hex1);
  const rgb2 = hexToRgb(hex2);
  if (!rgb1 || !rgb2) return 4.5;
  const l1 = relativeLuminance(rgb1);
  const l2 = relativeLuminance(rgb2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}
