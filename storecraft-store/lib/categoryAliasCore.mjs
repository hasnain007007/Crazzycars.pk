/**
 * Category handle aliases (old / shortened category handles → live category slugs).
 * No imports: browser code (lib/categories.js → categoryHref) uses this without
 * pulling in the old-address redirect lists (deletedUrlRedirects.mjs, ~13 KB).
 * legacyHandleMaps.mjs re-exports everything here; next.config.mjs reuses it.
 */

export const CATEGORY_HANDLE_ALIASES = {
  "body-kit": "body-kits-extensions",
  "body-kits": "body-kits-extensions",
  bodykits: "body-kits-extensions",
  "body-kits-and-extensions": "body-kits-extensions",
  "car-body-kit": "body-kits-extensions",
  "car-body-kits": "body-kits-extensions",
  "car-lighting": "led-lighting",
  lighting: "led-lighting",
  "led-lights": "led-lighting",
  "car-lights": "led-lighting",
  headlights: "led-headlights-bulbs",
  "head-lights": "led-headlights-bulbs",
  "led-headlights": "led-headlights-bulbs",
  "fog-lights": "fog-lamps-drl-covers",
  "fog-lamps": "fog-lamps-drl-covers",
  "car-care": "car-care-safety",
  "car-emergency-safety-products": "car-care-safety",
  "steering-covers": "steering-wheel-covers",
  "car-steering-wheel-covers": "steering-wheel-covers",
  // Empty mobile-holders shelf is 410; send legacy phone-holder URLs to gadgets.
  "phone-holders": "gadgets",
  "mobile-holders-chargers": "gadgets",
  louvers: "quarter-window-louvers",
  "door-mouldings": "exterior",
  "exterior-chrome-trim": "exterior",
  "interior-chrome-trim": "interior",
  "wind-deflectors": "air-press",
  "fuel-tank-covers": "exterior",
  "wheel-tyre-care": "car-care-cleaning",
  "android-lcd-panels": "gadgets",
  "scratch-swirl-restore": "car-care-cleaning",
  "window-louvers": "quarter-window-louvers",
  "car-quarter-window-louvers": "quarter-window-louvers",
  "mirror-covers": "side-mirror-covers",
  "side-mirror": "side-mirror-covers",
  "carbon-fiber-side-mirror-covers": "side-mirror-covers",
  "side-skirts": "splitters-side-skirts",
  "car-splitters-side-skirts": "splitters-side-skirts",
  "car-spoilers-diffusers": "spoilers-diffusers",
  "interior-light": "interior-lights",
  "interior-lights": "interior-lights",
  carbon: "carbon-fiber",
  "carbon-fiber-car-accessories-shop-online-crazzycars-pk": "carbon-fiber",
  "exhaust-tips": "exhaust-systems-tips",
  "car-exhaust-systems-tips": "exhaust-systems-tips",
  "door-handles": "door-handle-covers",
  grilles: "front-grilles",
  grille: "front-grilles",
  "fender-lights": "fender-light",
  curtains: "car-curtains",
  perfume: "fragrances",
  perfumes: "fragrances",
  "shift-knobs": "shift-knob-accessories",
  organizers: "car-organizers",
  "air-freshener": "air-freshener-decoration",
  "air-freshner": "air-freshener-decoration",
  "air-freshner-and-decoration": "air-freshener-decoration",
  "universal-car-accessories": "universal-accessories",
};

export function normalizeCategoryHandle(raw) {
  return String(raw || "")
    .trim()
    .replace(/^\/+|\/+$/g, "")
    .toLowerCase();
}

export function aliasedCategorySlug(handle) {
  const key = normalizeCategoryHandle(handle);
  if (!key) return null;
  return CATEGORY_HANDLE_ALIASES[key] || null;
}
