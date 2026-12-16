export type UserRole = "owner" | "admin";

export type RestaurantStatus =
  | "pending"
  | "approved"
  | "changes_required"
  | "rejected"
  | "suspended";

export type CurrencyCode = "INR" | "USD" | "EUR" | "GBP" | "AED";

export interface ThemeSection {
  id: string;
  type: "hero" | "about" | "featured" | "menu" | "contact";
  enabled: boolean;
  title?: string;
}

export interface ThemeSettings {
  mode: "light" | "dark";
  layout: "classic" | "cards" | "compact";
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  textColor: string;
  fontFamily: "sans" | "serif" | "display";
  coverImage?: string;
  aboutText?: string;
  hoursText?: string;
  showLogo: boolean;
  showVegFilter: boolean;
  sections: ThemeSection[];
}

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  password_hash: string;
  role: UserRole;
  verified: number;
  otp_code: string | null;
  otp_expires_at: string | null;
  reset_token: string | null;
  reset_expires_at: string | null;
  failed_login_attempts: number;
  lockout_until: string | null;
  created_at: string;
  updated_at: string;
}

export interface RestaurantRecord {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  short_code: string;
  slug_locked: number;
  logo_url: string | null;
  address: string;
  contact_phone: string;
  contact_email: string;
  currency: CurrencyCode;
  status: RestaurantStatus;
  subscription_active?: number | boolean;
  review_notes: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TemplateRecord {
  id: string;
  name: string;
  category_tag: string;
  description: string;
  preview_image: string | null;
  default_theme_settings: string;
  is_active: number;
  created_at: string;
}

export interface ThemeRecord {
  id: string;
  restaurant_id: string | null;
  template_id: string | null;
  name: string;
  settings: string;
  created_at: string;
  updated_at: string;
}

export interface MenuRecord {
  id: string;
  restaurant_id: string;
  name: string;
  status: "draft" | "published";
  theme_id: string | null;
  language: string;
  available_languages: string;
  published_snapshot: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CategoryRecord {
  id: string;
  menu_id: string;
  name: string;
  sort_order: number;
  created_at: string;
}

export interface ItemRecord {
  id: string;
  category_id: string;
  name: string;
  description: string;
  price: number;
  image_url: string | null;
  is_veg: number;
  is_available: number;
  sort_order: number;
  created_at: string;
}

export interface QRCodeRecord {
  id: string;
  restaurant_id: string;
  menu_id: string;
  table_label: string | null;
  short_code: string;
  url: string;
  png_url: string | null;
  svg_url: string | null;
  created_at: string;
}

export interface PublishedTranslationMap {
  [language: string]: {
    categories: Record<string, { name: string }>;
    items: Record<string, { name: string; description: string }>;
  };
}

export interface PublishedMenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string | null;
  isVeg: boolean;
  isAvailable: boolean;
  sortOrder: number;
}

export interface PublishedMenuCategory {
  id: string;
  name: string;
  sortOrder: number;
  items: PublishedMenuItem[];
}

export interface PublishedMenuSnapshot {
  menuId: string;
  menuName: string;
  restaurantId: string;
  restaurantName: string;
  slug: string;
  shortCode: string;
  logoUrl: string | null;
  address: string;
  contactPhone: string;
  currency: CurrencyCode;
  defaultLanguage: string;
  availableLanguages: string[];
  theme: ThemeSettings;
  categories: PublishedMenuCategory[];
  translations: PublishedTranslationMap;
  publishedAt: string;
}
