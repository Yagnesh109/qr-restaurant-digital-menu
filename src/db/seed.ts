import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { getDb } from "@/db";
import type { PublishedMenuSnapshot, ThemeSettings } from "@/types/menu";

let seeded = false;

export const SEEDED_TEMPLATES: Array<{
  id: string;
  name: string;
  category_tag: string;
  description: string;
  settings: ThemeSettings;
}> = [
  {
    id: "tpl-artisan-cafe",
    name: "Artisan Cafe",
    category_tag: "Cafe & Bakery",
    description:
      "Warm cream canvas with espresso accents and editorial serif headings.",
    settings: {
      mode: "light",
      layout: "cards",
      primaryColor: "#b45309",
      secondaryColor: "#f59e0b",
      backgroundColor: "#fffbeb",
      textColor: "#292524",
      fontFamily: "serif",
      aboutText: "Single-origin brews, sourdough bakes & warm hospitality.",
      hoursText: "Mon–Sun · 8:00 AM – 10:00 PM",
      showLogo: true,
      showVegFilter: true,
      sections: [
        { id: "s1", type: "hero", enabled: true, title: "Welcome" },
        { id: "s2", type: "featured", enabled: true, title: "Barista Picks" },
        { id: "s3", type: "menu", enabled: true, title: "Menu" },
        { id: "s4", type: "about", enabled: true, title: "Our Story" },
        { id: "s5", type: "contact", enabled: true, title: "Visit & Hours" },
      ],
    },
  },
  {
    id: "tpl-fine-dining-noir",
    name: "Fine Dining Noir",
    category_tag: "Fine Dining",
    description:
      "Charcoal dark-mode luxury with champagne gold accents and classic hierarchy.",
    settings: {
      mode: "dark",
      layout: "classic",
      primaryColor: "#d97706",
      secondaryColor: "#fbbf24",
      backgroundColor: "#111827",
      textColor: "#f9fafb",
      fontFamily: "serif",
      aboutText: "Seasonal tasting plates and curated cellar pairings.",
      hoursText: "Tue–Sun · 6:00 PM – 11:30 PM",
      showLogo: true,
      showVegFilter: true,
      sections: [
        { id: "s1", type: "hero", enabled: true, title: "Evening Selection" },
        { id: "s2", type: "featured", enabled: true, title: "Chef Signature" },
        { id: "s3", type: "menu", enabled: true, title: "Courses" },
        { id: "s4", type: "about", enabled: true, title: "Philosophy" },
        { id: "s5", type: "contact", enabled: true, title: "Reservations" },
      ],
    },
  },
  {
    id: "tpl-fast-food-express",
    name: "Fast Food Express",
    category_tag: "Quick Service",
    description:
      "High-contrast energetic palette built for fast scanning and bold combos.",
    settings: {
      mode: "light",
      layout: "compact",
      primaryColor: "#dc2626",
      secondaryColor: "#f97316",
      backgroundColor: "#ffffff",
      textColor: "#0f172a",
      fontFamily: "sans",
      aboutText: "Smashed patties, crispy wings and hand-spun shakes in minutes.",
      hoursText: "Daily · 11:00 AM – Midnight",
      showLogo: true,
      showVegFilter: true,
      sections: [
        { id: "s1", type: "hero", enabled: true, title: "Combos of the Day" },
        { id: "s2", type: "featured", enabled: true, title: "Fan Favorites" },
        { id: "s3", type: "menu", enabled: true, title: "Order Now" },
        { id: "s4", type: "contact", enabled: true, title: "Drive-Thru & Takeout" },
      ],
    },
  },
  {
    id: "tpl-minimal-bistro",
    name: "Minimalist Modern Bistro",
    category_tag: "Modern European",
    description:
      "Scandinavian simplicity with neutral sand tones and airy typography.",
    settings: {
      mode: "light",
      layout: "cards",
      primaryColor: "#0f766e",
      secondaryColor: "#14b8a6",
      backgroundColor: "#f8fafc",
      textColor: "#1e293b",
      fontFamily: "sans",
      aboutText: "Locally sourced produce crafted into quiet, thoughtful plates.",
      hoursText: "Wed–Sun · 12:00 PM – 10:30 PM",
      showLogo: true,
      showVegFilter: true,
      sections: [
        { id: "s1", type: "hero", enabled: true, title: "Table For Two" },
        { id: "s2", type: "featured", enabled: true, title: "Harvest Highlights" },
        { id: "s3", type: "menu", enabled: true, title: "Daily Board" },
        { id: "s4", type: "about", enabled: true, title: "Growers & Producers" },
        { id: "s5", type: "contact", enabled: true, title: "Location" },
      ],
    },
  },
  {
    id: "tpl-cocktail-lounge",
    name: "Velvet Cocktail Lounge",
    category_tag: "Bar & Lounge",
    description:
      "Moody plum & brass ambiance tailored for drinks lists and late bites.",
    settings: {
      mode: "dark",
      layout: "cards",
      primaryColor: "#a855f7",
      secondaryColor: "#ec4899",
      backgroundColor: "#09090b",
      textColor: "#f4f4f5",
      fontFamily: "display",
      aboutText: "Clarified punches, rare agave, and vinyl spinning till 2 AM.",
      hoursText: "Tue–Sun · 5:00 PM – 2:00 AM",
      showLogo: true,
      showVegFilter: false,
      sections: [
        { id: "s1", type: "hero", enabled: true, title: "Tonight's Pours" },
        { id: "s2", type: "featured", enabled: true, title: "Signature Libations" },
        { id: "s3", type: "menu", enabled: true, title: "Drinks & Bites" },
        { id: "s4", type: "contact", enabled: true, title: "Table Service" },
      ],
    },
  },
  {
    id: "tpl-traditional-spice",
    name: "Heritage Spice Kitchen",
    category_tag: "Indian Traditional",
    description:
      "Warm turmeric and terracotta palette honoring royal tandoor recipes.",
    settings: {
      mode: "light",
      layout: "cards",
      primaryColor: "#c2410c",
      secondaryColor: "#eab308",
      backgroundColor: "#fffbeb",
      textColor: "#431407",
      fontFamily: "serif",
      aboutText: "Dum-cooked curries and charcoal breads rooted in royal kitchens.",
      hoursText: "Daily · 12:00 PM – 11:30 PM",
      showLogo: true,
      showVegFilter: true,
      sections: [
        { id: "s1", type: "hero", enabled: true, title: "Dastarkhwan" },
        { id: "s2", type: "featured", enabled: true, title: "Ustad's Handi" },
        { id: "s3", type: "menu", enabled: true, title: "Royal Fare" },
        { id: "s4", type: "about", enabled: true, title: "Heritage & Spices" },
        { id: "s5", type: "contact", enabled: true, title: "Find Us" },
      ],
    },
  },
];

export async function ensureSeeded(): Promise<void> {
  if (seeded) return;
  const db = getDb();

  const existingUsers = (await db
    .prepare("SELECT COUNT(*) as count FROM users")
    .get()) as { count: number | string } | undefined;

  const countNum = Number(existingUsers?.count ?? 0);
  if (countNum > 0) {
    seeded = true;
    return;
  }

  const adminId = "user-admin-1";
  const ownerAnitaId = "user-owner-anita";
  const ownerRahulId = "user-owner-rahul";

  const adminHash = bcrypt.hashSync("Admin@123456", 10);
  const ownerHash = bcrypt.hashSync("Owner@123456", 10);

  const insertUser = db.prepare(`
    INSERT INTO users (id, name, email, phone, password_hash, role, verified)
    VALUES (?, ?, ?, ?, ?, ?, TRUE)
  `);

  await insertUser.run(
    adminId,
    "Meera Sharma (Admin)",
    "admin@qrmenu.local",
    "+91 98000 00001",
    adminHash,
    "admin"
  );
  await insertUser.run(
    ownerAnitaId,
    "Anita Verma",
    "anita@cafe.local",
    "+91 98111 22334",
    ownerHash,
    "owner"
  );
  await insertUser.run(
    ownerRahulId,
    "Rahul Kapoor",
    "rahul@hotel.local",
    "+91 98222 44556",
    ownerHash,
    "owner"
  );

  // Seed 6 templates (FR-TP-01)
  const insertTemplate = db.prepare(`
    INSERT INTO templates (id, name, category_tag, description, preview_image, default_theme_settings, is_active)
    VALUES (?, ?, ?, ?, ?, ?, TRUE)
  `);

  for (const tpl of SEEDED_TEMPLATES) {
    await insertTemplate.run(
      tpl.id,
      tpl.name,
      tpl.category_tag,
      tpl.description,
      null,
      JSON.stringify(tpl.settings)
    );
  }

  // Seed Active Restaurant: Spice Garden (PRD example slug: /m/spice-garden)
  const restSpiceId = "rest-spice-garden";
  const restBeanId = "rest-bean-crumb";
  const restRoyalId = "rest-royal-palms";

  const insertRest = db.prepare(`
    INSERT INTO restaurants (
      id, owner_id, name, slug, short_code, slug_locked, logo_url,
      address, contact_phone, contact_email, currency, status, review_notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  await insertRest.run(
    restSpiceId,
    ownerAnitaId,
    "Spice Garden",
    "spice-garden",
    "k3F9aZ",
    true,
    null,
    "42 Connaught Circus, New Delhi 110001",
    "+91 11 4567 8910",
    "hello@spicegarden.in",
    "INR",
    "approved",
    "Verified hospitality license and GST details."
  );

  await insertRest.run(
    restBeanId,
    ownerAnitaId,
    "Bean & Crumb Cafe",
    "bean-crumb-cafe",
    "bC72mP",
    false,
    null,
    "18 Indiranagar 100ft Rd, Bengaluru 560038",
    "+91 80 4123 7788",
    "anita@beancrumb.in",
    "INR",
    "pending",
    null
  );

  await insertRest.run(
    restRoyalId,
    ownerRahulId,
    "Royal Palms Bistro",
    "royal-palms-bistro",
    "rP91xQ",
    false,
    null,
    "7 Marine Drive, Mumbai 400020",
    "+91 22 6611 9000",
    "rahul@royalpalms.in",
    "INR",
    "changes_required",
    "Please update full street address with PIN code and verify contact phone."
  );

  // Status history
  const insertHistory = db.prepare(`
    INSERT INTO restaurant_status_history (id, restaurant_id, from_status, to_status, actor_id, reason)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  await insertHistory.run(
    crypto.randomUUID(),
    restSpiceId,
    null,
    "pending",
    ownerAnitaId,
    "Initial onboarding submission"
  );
  await insertHistory.run(
    crypto.randomUUID(),
    restSpiceId,
    "pending",
    "approved",
    adminId,
    "Verified hospitality license and GST details."
  );
  await insertHistory.run(
    crypto.randomUUID(),
    restBeanId,
    null,
    "pending",
    ownerAnitaId,
    "Initial onboarding submission"
  );
  await insertHistory.run(
    crypto.randomUUID(),
    restRoyalId,
    "pending",
    "changes_required",
    adminId,
    "Please update full street address with PIN code and verify contact phone."
  );

  // Theme for Spice Garden
  const themeId = "theme-spice-garden";
  const spiceTheme = SEEDED_TEMPLATES[5].settings; // Traditional Spice
  await db.prepare(`
    INSERT INTO themes (id, restaurant_id, template_id, name, settings)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    themeId,
    restSpiceId,
    "tpl-traditional-spice",
    "Spice Garden Heritage",
    JSON.stringify(spiceTheme)
  );

  // Published Menu for Spice Garden
  const menuId = "menu-spice-main";
  const catStarters = "cat-spice-starters";
  const catMains = "cat-spice-mains";
  const catDrinks = "cat-spice-drinks";
  const catDesserts = "cat-spice-desserts";

  const categoriesData = [
    { id: catStarters, name: "Starters & Tandoor", order: 0 },
    { id: catMains, name: "Signature Curries & Mains", order: 1 },
    { id: catDrinks, name: "Beverages & Coolers", order: 2 },
    { id: catDesserts, name: "Indian Sweets", order: 3 },
  ];

  const itemsData = [
    {
      id: "item-paneer-tikka",
      catId: catStarters,
      name: "Paneer Tikka",
      desc: "Char-grilled cottage cheese marinated in hung curd, Kashmiri chilli & ajwain.",
      price: 24950,
      veg: 1,
      avail: 1,
      order: 0,
    },
    {
      id: "item-tandoori-chicken",
      catId: catStarters,
      name: "Old Delhi Tandoori Chicken",
      desc: "Half spring chicken roasted over charcoal with mint chutney and pickled shallots.",
      price: 38900,
      veg: 0,
      avail: 1,
      order: 1,
    },
    {
      id: "item-crispy-lotus",
      catId: catStarters,
      name: "Crispy Honey Chilli Lotus Stem",
      desc: "Wok-tossed crunchy lotus stem glazed with toasted sesame and spring onion.",
      price: 22900,
      veg: 1,
      avail: 1,
      order: 2,
    },
    {
      id: "item-dal-makhani",
      catId: catMains,
      name: "24-Hour Dal Makhani",
      desc: "Slow-simmered black lentils finished with white butter and cream.",
      price: 31000,
      veg: 1,
      avail: 1,
      order: 0,
    },
    {
      id: "item-butter-chicken",
      catId: catMains,
      name: "Smoked Butter Chicken",
      desc: "Tandoor-pulled chicken tikka simmered in velvety tomato-fenugreek gravy.",
      price: 42500,
      veg: 0,
      avail: 1,
      order: 1,
    },
    {
      id: "item-dum-biryani",
      catId: catMains,
      name: "Awadhi Subz Dum Biryani",
      desc: "Saffron basmati rice sealed in clay pot with seasonal vegetables & burani raita.",
      price: 34000,
      veg: 1,
      avail: 0, // Sold out example (FR-MB-07)
      order: 2,
    },
    {
      id: "item-mango-lassi",
      catId: catDrinks,
      name: "Alphonso Mango Lassi",
      desc: "Chilled churned yogurt blended with Ratnagiri Alphonso pulp and cardamom.",
      price: 14500,
      veg: 1,
      avail: 1,
      order: 0,
    },
    {
      id: "item-masala-shikanji",
      catId: catDrinks,
      name: "Fresh Mint Shikanji",
      desc: "Sparkling lime refresher with roasted cumin, black salt and crushed mint.",
      price: 11000,
      veg: 1,
      avail: 1,
      order: 1,
    },
    {
      id: "item-gulab-jamun",
      catId: catDesserts,
      name: "Warm Angoori Gulab Jamun",
      desc: "Fried milk dumplings soaked in saffron-rose syrup with crushed pistachios.",
      price: 18000,
      veg: 1,
      avail: 1,
      order: 0,
    },
  ];

  const snapshot: PublishedMenuSnapshot = {
    menuId,
    menuName: "All-Day Dining Menu",
    restaurantId: restSpiceId,
    restaurantName: "Spice Garden",
    slug: "spice-garden",
    shortCode: "k3F9aZ",
    currency: "INR",
    logoUrl: null,
    address: "42 Connaught Circus, New Delhi 110001",
    contactPhone: "+91 11 4567 8910",
    defaultLanguage: "en",
    availableLanguages: ["en", "hi"],
    theme: spiceTheme,
    categories: categoriesData.map((c) => ({
      id: c.id,
      name: c.name,
      sortOrder: c.order,
      items: itemsData
        .filter((i) => i.catId === c.id)
        .map((i) => ({
          id: i.id,
          name: i.name,
          description: i.desc,
          price: i.price,
          imageUrl: null,
          isVeg: Boolean(i.veg),
          isAvailable: Boolean(i.avail),
          sortOrder: i.order,
        })),
    })),
    translations: {
      hi: {
        categories: {
          [catStarters]: { name: "स्टार्टर्स और तंदूर" },
          [catMains]: { name: "खास करी और मुख्य व्यंजन" },
          [catDrinks]: { name: "पेय पदार्थ" },
          [catDesserts]: { name: "मिठाइयाँ" },
        },
        items: {
          "item-paneer-tikka": {
            name: "पनीर टिक्का",
            description: "हंग कर्ड, कश्मीरी मिर्च और अजवाइन में मैरिनेट किया गया चार-ग्रिल्ड पनीर।",
          },
          "item-dal-makhani": {
            name: "24 घंटे की दाल मखनी",
            description: "सफेद मक्खन और क्रीम के साथ धीमी आंच पर पकी काली दाल।",
          },
          "item-mango-lassi": {
            name: "अल्फांसो मैंगो लस्सी",
            description: "रत्नागिरी आम और इलायची के साथ ठंडी मलाईदार लस्सी।",
          },
        },
      },
    },
    publishedAt: new Date().toISOString(),
  };

  await db.prepare(`
    INSERT INTO menus (
      id, restaurant_id, name, status, theme_id, language, available_languages, published_snapshot, published_at
    ) VALUES (?, ?, ?, 'published', ?, 'en', '["en","hi"]', ?, datetime('now'))
  `).run(menuId, restSpiceId, "All-Day Dining Menu", themeId, JSON.stringify(snapshot));

  const insertCat = db.prepare(`
    INSERT INTO categories (id, menu_id, name, sort_order) VALUES (?, ?, ?, ?)
  `);
  for (const c of categoriesData) {
    await insertCat.run(c.id, menuId, c.name, c.order);
  }

  const insertItem = db.prepare(`
    INSERT INTO items (id, category_id, name, description, price, image_url, is_veg, is_available, sort_order)
    VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?)
  `);
  for (const it of itemsData) {
    await insertItem.run(it.id, it.catId, it.name, it.desc, it.price, Boolean(it.veg), Boolean(it.avail), it.order);
  }

  // Seed Hindi translations
  const insertTrans = db.prepare(`
    INSERT INTO menu_translations (id, menu_id, language, entity_type, entity_id, translated_name, translated_description)
    VALUES (?, ?, 'hi', ?, ?, ?, ?)
  `);
  for (const [catId, val] of Object.entries(snapshot.translations.hi.categories)) {
    await insertTrans.run(crypto.randomUUID(), menuId, "category", catId, val.name, null);
  }
  for (const [itemId, val] of Object.entries(snapshot.translations.hi.items)) {
    await insertTrans.run(crypto.randomUUID(), menuId, "item", itemId, val.name, val.description);
  }

  // Seed QR code + sample scan events for Spice Garden
  const qrMainId = "qr-spice-main";
  const qrT1Id = "qr-spice-t1";
  await db.prepare(`
    INSERT INTO qr_codes (id, restaurant_id, menu_id, table_label, short_code, url)
    VALUES (?, ?, ?, NULL, 'k3F9aZ', '/m/spice-garden')
  `).run(qrMainId, restSpiceId, menuId);

  await db.prepare(`
    INSERT INTO qr_codes (id, restaurant_id, menu_id, table_label, short_code, url)
    VALUES (?, ?, ?, 'T1', 'k3F9aZ', '/m/spice-garden?table=T1')
  `).run(qrT1Id, restSpiceId, menuId);

  const insertScan = db.prepare(`
    INSERT INTO scan_events (qr_code_id, restaurant_id, table_label, scanned_at, device_type)
    VALUES (?, ?, ?, datetime('now', ?), ?)
  `);
  const scanSamples: Array<[string, string | null, string, "ios" | "android" | "other"]> = [
    [qrMainId, null, "-6 days", "android"],
    [qrMainId, null, "-5 days", "ios"],
    [qrT1Id, "T1", "-4 days", "android"],
    [qrT1Id, "T1", "-3 days", "ios"],
    [qrMainId, null, "-2 days", "android"],
    [qrT1Id, "T1", "-1 days", "ios"],
    [qrMainId, null, "-4 hours", "android"],
    [qrT1Id, "T1", "-1 hours", "ios"],
  ];
  for (const [qid, tbl, offset, dev] of scanSamples) {
    await insertScan.run(qid, restSpiceId, tbl, offset, dev);
  }

  // Seed initial audit log
  await db.prepare(`
    INSERT INTO audit_logs (id, actor_id, actor_email, action, target_type, target_id, reason)
    VALUES (?, ?, ?, 'restaurant.approved', 'restaurant', ?, 'Verified hospitality license and GST details.')
  `).run(crypto.randomUUID(), adminId, "admin@qrmenu.local", restSpiceId);

  seeded = true;
}

export function resetSeedFlagForTests(): void {
  seeded = false;
}
