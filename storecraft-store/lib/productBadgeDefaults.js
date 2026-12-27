/**
 * Product badge defaults. Kept apart from normalizeStoreSettings.js so browser code
 * (StoreSettingsContext) can use them without shipping the whole settings cleaner,
 * which pulls in a Node Buffer polyfill and the old-address redirect lists.
 */
export const DEFAULT_PRODUCT_BADGE_UI = {
  enabled: true,
  showSaleBadge: true,
  showNewBadge: true,
  showCodBadge: false,
  saleBadgeText: "Sale",
  newBadgeText: "New",
  saleBadgeColor: "#C41E1E",
  newBadgeColor: "#111111",
  codBadgeText: "Cash on delivery",
  codBadgeColor: "#6B7280",
};
