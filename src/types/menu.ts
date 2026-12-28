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
  cover_image_url?: string | null;
  description?: string | null;
  cuisine_type?: string | null;
  opening_hours?: string | null;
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

export interface RestaurantSummary extends RestaurantRecord {
  menu_count: number;
  published_menu_count: number;
  scan_count: number;
  order_count?: number;
  today_order_count?: number;
  qr_count?: number;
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
  is_enabled?: number | boolean;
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
  is_featured?: number | boolean;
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
  is_active?: number | boolean;
  scan_count?: number;
  menu_name?: string;
  created_at: string;
}

export interface RestaurantTableRecord {
  id: string;
  restaurant_id: string;
  table_label: string;
  capacity: number;
  zone: string | null;
  qr_code_id: string | null;
  qr_url?: string | null;
  qr_is_active?: number | boolean | null;
  active_order_count?: number;
  active_order_total?: number;
  created_at: string;
  updated_at: string;
}

export interface NotificationRecord {
  id: string;
  user_id: string | null;
  channel: "email" | "sms";
  recipient: string;
  subject: string;
  body: string;
  status: string;
  is_read?: number | boolean;
  category?: string;
  created_at: string;
}

export interface ImportJobRecord {
  id: string;
  restaurant_id: string;
  menu_id: string;
  menu_name?: string;
  filename: string;
  total_rows: number;
  valid_rows: number;
  error_rows: number;
  status: string;
  errors_json: string | null;
  created_at: string;
}

export type OrderStatus =
  | "pending"
  | "preparing"
  | "ready"
  | "served"
  | "cancelled";

export interface OrderItemRecord {
  id: string;
  order_id: string;
  item_id: string | null;
  item_name: string;
  quantity: number;
  unit_price: number;
  notes: string | null;
}

export interface OrderStatusHistoryEntry {
  status: OrderStatus;
  at: string;
  reason?: string | null;
  actor?: string | null;
}

export interface OrderRecord {
  id: string;
  order_code?: string | null;
  restaurant_id: string;
  restaurant_name: string;
  currency: CurrencyCode;
  menu_id?: string | null;
  table_number: string;
  customer_name?: string | null;
  table_confirmed: number | boolean;
  status: OrderStatus;
  total_amount: number;
  customer_notes: string | null;
  cancel_reason?: string | null;
  status_history_json?: string | null;
  created_at: string;
  updated_at?: string;
  items: OrderItemRecord[];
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
