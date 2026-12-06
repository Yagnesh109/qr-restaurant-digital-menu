export type SupportedMenuLang = "en" | "hi";

export interface MenuUiStrings {
  digitalMenu: string;
  table: string;
  searchPlaceholder: string;
  all: string;
  veg: string;
  nonVeg: string;
  noDishesTitle: string;
  noDishesSubtitle: string;
  itemSingular: string;
  itemPlural: string;
  unavailable: string;
  currentlyUnavailable: string;
  aboutUs: string;
  visitAndContact: string;
  freshlyPrepared: string;
  priceOrderAtTable: string;
  footerNote: (currency: string) => string;
  reportIssue: string;
  reportTitle: string;
  reportSubtitle: string;
  reportThanks: string;
  reportReasonLabel: string;
  reportReasonPlaceholder: string;
  reportDetailsLabel: string;
  cancel: string;
  submitReport: string;
  closeDishDetails: string;
  selectLanguage: string;
}

export const MENU_UI_STRINGS: Record<SupportedMenuLang, MenuUiStrings> = {
  en: {
    digitalMenu: "Digital Menu",
    table: "Table",
    searchPlaceholder: "Search dishes, drinks...",
    all: "All",
    veg: "Veg",
    nonVeg: "Non-Veg",
    noDishesTitle: "No dishes match your filter",
    noDishesSubtitle: "Try clearing your search or switching dietary filters.",
    itemSingular: "item",
    itemPlural: "items",
    unavailable: "Unavailable",
    currentlyUnavailable: "Currently Unavailable",
    aboutUs: "About Us",
    visitAndContact: "Visit & Contact",
    freshlyPrepared: "Freshly prepared by our kitchen.",
    priceOrderAtTable: "Price (Order at table)",
    footerNote: (currency) =>
      `Powered by MenuPulse QR · Prices in ${currency} · Order in person at your table`,
    reportIssue: "Report an issue with this menu",
    reportTitle: "Report Menu Content",
    reportSubtitle:
      "Help keep MenuPulse safe. Reports are reviewed by our platform team.",
    reportThanks: "Thank you. Your report has been logged for admin review.",
    reportReasonLabel: "Reason",
    reportReasonPlaceholder: "e.g., Misleading pricing or inappropriate content",
    reportDetailsLabel: "Details (optional)",
    cancel: "Cancel",
    submitReport: "Submit Report",
    closeDishDetails: "Close dish details",
    selectLanguage: "Select menu language",
  },
  hi: {
    digitalMenu: "डिजिटल मेन्यू",
    table: "टेबल",
    searchPlaceholder: "व्यंजन, पेय खोजें...",
    all: "सभी",
    veg: "शाकाहारी",
    nonVeg: "मांसाहारी",
    noDishesTitle: "कोई व्यंजन आपके फ़िल्टर से मेल नहीं खाता",
    noDishesSubtitle: "खोज साफ़ करने या फ़िल्टर बदलने का प्रयास करें।",
    itemSingular: "आइटम",
    itemPlural: "आइटम",
    unavailable: "उपलब्ध नहीं",
    currentlyUnavailable: "वर्तमान में उपलब्ध नहीं",
    aboutUs: "हमारे बारे में",
    visitAndContact: "पता और संपर्क",
    freshlyPrepared: "हमारी रसोई द्वारा ताज़ा तैयार।",
    priceOrderAtTable: "मूल्य (टेबल पर ऑर्डर करें)",
    footerNote: (currency) =>
      `MenuPulse QR द्वारा संचालित · कीमतें ${currency} में · अपनी टेबल पर ऑर्डर करें`,
    reportIssue: "इस मेन्यू के बारे में समस्या की रिपोर्ट करें",
    reportTitle: "मेन्यू सामग्री की रिपोर्ट करें",
    reportSubtitle:
      "MenuPulse को सुरक्षित रखने में मदद करें। रिपोर्ट की समीक्षा हमारी टीम करती है।",
    reportThanks: "धन्यवाद। आपकी रिपोर्ट समीक्षा के लिए दर्ज कर ली गई है।",
    reportReasonLabel: "कारण",
    reportReasonPlaceholder: "जैसे, गलत कीमत या अनुचित सामग्री",
    reportDetailsLabel: "विवरण (वैकल्पिक)",
    cancel: "रद्द करें",
    submitReport: "रिपोर्ट सबमिट करें",
    closeDishDetails: "व्यंजन विवरण बंद करें",
    selectLanguage: "मेन्यू भाषा चुनें",
  },
};

export function getMenuUiStrings(lang: string): MenuUiStrings {
  const key = lang as SupportedMenuLang;
  return MENU_UI_STRINGS[key] || MENU_UI_STRINGS.en;
}
