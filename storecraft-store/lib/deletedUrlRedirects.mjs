/**
 * Explicit permanent redirects for deleted catalogue / car URLs (SEO audit 16 Oct 2026).
 * Keep free of `@/` imports — used from next.config.mjs and middleware.
 *
 * Every destination was verified 200 on crazzycars.pk before merge.
 */

/** @type {{ source: string, destination: string, permanent: true }[]} */
export const DELETED_URL_REDIRECTS = [
  { source: "/bmw-style-rgb-ac-vents-suzuki-swift-alto", destination: "/cars/suzuki-swift-2018-2024", permanent: true },
  { source: "/changan-alsvin-2021-present-rear-bumper-led-lights", destination: "/cars/changan-alsvin-2021-present", permanent: true },
  { source: "/gold-leopard-dashboard-ornament-sculpture", destination: "/categories/air-freshener-decoration", permanent: true },
  { source: "/gold-lion-dashboard-ornament-sculpture", destination: "/categories/air-freshener-decoration", permanent: true },
  // Empty shelves (0 live products) — 404 via isEmptyCategoryTree; keep slugs discoverable.
  { source: "/categories/fragrances", destination: "/categories/air-freshener-decoration", permanent: true },
  // Historical "Car HUD" demand is a product PDP, not a category shelf.
  { source: "/categories/car-hud", destination: "/car-heads-up-display-hud", permanent: true },
  { source: "/categories/hud", destination: "/car-heads-up-display-hud", permanent: true },
  { source: "/categories/heads-up-display", destination: "/car-heads-up-display-hud", permanent: true },
  { source: "/categories/hanging-perfumes", destination: "/categories/air-freshener-decoration", permanent: true },
  { source: "/haval-h6-rubber-infotainment-screen-protector", destination: "/cars/haval-h6-2021-present", permanent: true },
  { source: "/hks-style-chameleon-exhaust-muffler-tip-universal", destination: "/categories/exhaust-systems-tips", permanent: true },
  { source: "/honda-city-2015-2023-r-type-ducktail-trunk-spoiler", destination: "/cars/honda-city-classic-2009-2020", permanent: true },
  { source: "/honda-city-2021-2026-carbon-fiber-ac-vent-trims-3pcs", destination: "/cars/honda-city-2021-present", permanent: true },
  { source: "/honda-city-2021-2026-carbon-steering-multimedia-button-trims", destination: "/cars/honda-city-2021-present", permanent: true },
  { source: "/honda-city-2021-present-rear-bumper-led-lights", destination: "/cars/honda-city-2021-present", permanent: true },
  { source: "/honda-city-classic-2009-2020-rear-bumper-led-lights", destination: "/cars/honda-city-classic-2009-2020", permanent: true },
  { source: "/honda-civic-2022-ac-vent-carbon-fiber-trim-2pcs", destination: "/cars/honda-civic-11th-gen-2022-present", permanent: true },
  { source: "/honda-civic-rebirth-2012-2016-side-mirror-led-indicators", destination: "/cars/honda-civic-rebirth-2012-2016", permanent: true },
  { source: "/honda-civic-reborn-2006-2012-gear-box-carbon-fiber-trim", destination: "/cars/honda-civic-reborn-2006-2012", permanent: true },
  { source: "/honda-civic-x-2016-2021-ac-vent-frame-carbon-fiber-trims", destination: "/cars/honda-civic-x-2016-2021", permanent: true },
  { source: "/honda-civic-x-2016-2021-complete-interior-carbon-fiber-trim-kit", destination: "/cars/honda-civic-x-2016-2021", permanent: true },
  { source: "/honda-civic-x-2016-2021-fender-led-marker-indicators", destination: "/cars/honda-civic-x-2016-2021", permanent: true },
  { source: "/honda-civic-x-2016-2021-front-reading-light-carbon-fiber-trim", destination: "/cars/honda-civic-x-2016-2021", permanent: true },
  { source: "/honda-civic-x-2016-2021-jdm-ducktail-trunk-spoiler", destination: "/cars/honda-civic-x-2016-2021", permanent: true },
  { source: "/honda-civic-x-2016-2021-rear-diffuser-black-red-quad-tip", destination: "/cars/honda-civic-x-2016-2021", permanent: true },
  { source: "/honda-civic-x-2016-2021-rear-window-back-screen-louver", destination: "/cars/honda-civic-x-2016-2021", permanent: true },
  { source: "/honda-civic-x-2016-2021-type-r-front-bumper-mesh-inserts", destination: "/cars/honda-civic-x-2016-2021", permanent: true },
  { source: "/honda-civic-x-2016-2021-type-r-rear-bumper-reflector-led", destination: "/cars/honda-civic-x-2016-2021", permanent: true },
  { source: "/hyundai-carbon-fiber-steering-wheel-monogram", destination: "/categories/exterior", permanent: true },
  { source: "/hyundai-elantra-2020-2024-rear-window-roof-spoiler", destination: "/cars/hyundai-elantra-2020-2024", permanent: true },
  { source: "/hyundai-elantra-2020-2024-trunk-lip-spoiler", destination: "/cars/hyundai-elantra-2020-2024", permanent: true },
  { source: "/jasma-style-dual-burnt-stainless-exhaust-muffler-tip", destination: "/categories/exhaust-systems-tips", permanent: true },
  { source: "/suzuki-alto-2019-2026-lava-rear-bumper-lights", destination: "/cars/suzuki-alto-2020-present", permanent: true },
  { source: "/suzuki-alto-2019-2026-txr-iconic-air-press-door-visors", destination: "/cars/suzuki-alto-2020-present", permanent: true },
  { source: "/suzuki-alto-carbon-fiber-door-handle-covers-4pcs", destination: "/cars/suzuki-alto-2020-present", permanent: true },
  { source: "/suzuki-fronx-rear-bumper-led-lights", destination: "/categories/rear-reflectors", permanent: true },
  { source: "/suzuki-wagonr-cultus-alto-smoke-fender-running-indicators", destination: "/categories/fender-light", permanent: true },
  { source: "/toyota-corolla-2014-2026-rear-bumper-led-lights", destination: "/cars/toyota-corolla-e170-2014-2026", permanent: true },
  // Active PDP — do not redirect; was incorrectly mapped to a car hub (sitemap gap).
  { source: "/toyota-corolla-e140-2009-2014-rear-bumper-led-lights", destination: "/cars/toyota-corolla-e140-2009-2014", permanent: true },
  { source: "/toyota-fortuner-led-tail-lights-pair", destination: "/cars/toyota-fortuner-2020-present", permanent: true },
  { source: "/toyota-mark-x-side-mirror-led-indicators", destination: "/cars/toyota-mark-x-2009-2022", permanent: true },
  { source: "/toyota-prius-30-side-mirror-led-indicators", destination: "/cars/toyota-prius-2009-2015", permanent: true },
  { source: "/trd-style-seat-belt-buckle-clips-pair", destination: "/categories/universal-accessories", permanent: true },
  { source: "/universal-carbon-fiber-style-door-handle-covers", destination: "/categories/door-handle-covers", permanent: true },
  { source: "/universal-galaxy-starry-sky-sunroof-headliner-film", destination: "/categories/interior-lights", permanent: true },
  { source: "/universal-led-rear-lip-spoiler-kit", destination: "/categories/spoilers-diffusers", permanent: true },
  { source: "/universal-rgb-headlight-drl-strip-kit", destination: "/categories/led-headlights-bulbs", permanent: true },
  {
    source: "/universal-suzuki-automatic-gear-shift-knob-7-colour-rgb-crystal",
    destination: "/categories/universal-accessories",
    permanent: true,
  },
  // No Fronx car page in the live catalogue — closest Suzuki generation page.
  { source: "/cars/suzuki-fronx-2025-present", destination: "/cars/suzuki-swift-2025-present", permanent: true },
  // Empty vehicle hubs with no live equivalent — return 404 (do not redirect to /cars).
  // Removed: audi-a5-*, honda-hrv / honda-hr-v, byd-shark6 (T10a).
  { source: "/cars/suzuki-mehran-1989-2019", destination: "/cars", permanent: true },
  // HOLD (founder 2026-11-11): do NOT 301
  // /toyota-corolla-2014-2026-side-mirror-led-indicators → neon pair.
  // Live evidence: distinct SKUs CC-COR-MIRROR-3 (Rs 8500, Neon/Sequential/RGB variants)
  // vs CC-0004 (Rs 6500, neon-only). Retain both canonical PDPs until proven identical.
  // Empty root categories (0 products) — stop soft-200 "coming soon" crawl waste.
  { source: "/categories/car-curtains", destination: "/categories/interior", permanent: true },
  { source: "/categories/polisher-machines-buffers", destination: "/categories/car-care-cleaning", permanent: true },
  { source: "/categories/mirror-hangings", destination: "/categories/air-freshener-decoration", permanent: true },
  { source: "/categories/shampoo-foam", destination: "/categories/car-care-cleaning", permanent: true },
  { source: "/categories/trunk-mats", destination: "/categories/floor-mats", permanent: true },
  { source: "/categories/seat-belt-accessories", destination: "/categories/interior", permanent: true },
  { source: "/categories/led-sill-plates", destination: "/categories/led-lighting", permanent: true },
  { source: "/categories/jump-starters-booster-cables", destination: "/categories/emergency-safety", permanent: true },
  { source: "/categories/door-guards", destination: "/categories/exterior", permanent: true },
  { source: "/categories/car-organizers", destination: "/categories/interior", permanent: true },
  { source: "/categories/luxury-7d-9d-floor-mats", destination: "/categories/floor-mats", permanent: true },
  { source: "/categories/stickers-monograms-emblems", destination: "/categories/exterior", permanent: true },
  // GSC "Not found (404)" audit 23 Nov 2026 — pages deleted/renamed (mostly 16–17 Nov)
  // without a redirect. Every destination verified 200 on crazzycars.pk before merge.
  { source: "/honda-civic-reborn-2006-2012-carbon-interior-combo", destination: "/cars/honda-civic-reborn-2006-2012", permanent: true },
  { source: "/toyota-corolla-2014-2026-carbon-interior-combo", destination: "/cars/toyota-corolla-e170-2014-2026", permanent: true },
  { source: "/toyota-corolla-2014-2026-side-mirror-neon-style-indicator", destination: "/toyota-corolla-2015-2026-led-side-mirror-neon-indicator-pair", permanent: true },
  { source: "/usb-galaxy-moon-star-projector-light-car-roof", destination: "/usb-car-roof-star-night-light-galaxy-projector", permanent: true },
  { source: "/honda-civic-reborn-2006-2012-carbon-fiber-gear-box-trim", destination: "/honda-civic-reborn-2006-2011-carbon-gear-shift-panel-cover", permanent: true },
  { source: "/batman-style-side-mirror-cover-toyota-corolla-e170-yaris-aqua-vitz", destination: "/toyota-corolla-2015-2022-batman-style-side-mirror-cover", permanent: true },
  { source: "/batman-style-side-mirror-cover-toyota-corolla-e170-yaris-aqua-vitz-crazzycars-pk", destination: "/toyota-corolla-2015-2022-batman-style-side-mirror-cover", permanent: true },
  { source: "/honda-civic-11th-gen-2022-2026-carbon-center-console-ac-vent-cover", destination: "/honda-civic-11th-gen-2022-2024-carbon-fiber-rear-armrest-air-vent-outlet-cover-trim", permanent: true },
  { source: "/honda-civic-11th-gen-2022-2026-carbon-dashboard-air-vent-trim-cover", destination: "/honda-civic-11th-gen-2022-2024-carbon-fiber-dashboard-ac-air-vent-trims", permanent: true },
  { source: "/toyota-corolla-2014-2023-interior-door-handle-carbon-fiber-trims-8pcs", destination: "/toyota-corolla-2014-2026-interior-door-handle-carbon-fiber-trims-4pcs", permanent: true },
  { source: "/toyota-corolla-2014-2023-interior-door-handle-carbon-fiber-trims-8pcs-crazzycars-pk", destination: "/toyota-corolla-2014-2026-interior-door-handle-carbon-fiber-trims-4pcs", permanent: true },
  { source: "/universal-sportline-full-kit-front-splitter-side-skirts-rear-red-black", destination: "/categories/splitters-side-skirts", permanent: true },
  { source: "/blogs/push-start-cover-carbon-key-fob-accessories-pakistan", destination: "/categories/key-covers-key-chains", permanent: true },
  { source: "/blogs/key-covers-key-chains-match-buttons-pakistan", destination: "/categories/key-covers-key-chains", permanent: true },
  { source: "/blogs/car-accessories-returns-wrong-item-pakistan-crazzycars", destination: "/blogs/car-accessories-returns-wrong-item-pakistan", permanent: true },
  { source: "/blogs/honda-city-2021-2026-carbon-interior-upgrades-pakistan", destination: "/blogs/honda-city-2021-modification-cost-pakistan", permanent: true },
  { source: "/blogs/honda-civic-11th-gen-carbon-fiber-interior-kit-pakistan-guide", destination: "/blogs/honda-civic-accessories-guide-every-generation", permanent: true },
  { source: "/blogs/cabin-mood-lighting-usb-atmosphere-digital-eyes-pakistan", destination: "/blogs/led-ambient-lighting-car-buyer-guide", permanent: true },
  { source: "/cars/1-genx120", destination: "/cars/toyota-mark-x-2004-1-genx120", permanent: true },
  { source: "/cars/tucson-hybrid-2025-nx4", destination: "/cars/hyundai-tucson-2020-2024", permanent: true },
  { source: "/cars/hyundai-tucson-hybrid-2024-tucson-hybrid-2025-nx4", destination: "/cars/hyundai-tucson-2020-2024", permanent: true },
  { source: "/cars/hyundai-tucson-hybrid-2020-elantra-hybrid-2025-nx4", destination: "/cars/hyundai-elantra-hybrid-2025-present", permanent: true },  // GSC "Not found (404)" audit 10 Dec 2026 — products/posts deleted without a redirect.
  // Target order: same part for the same car → that car's /cars page → category.
  // Every destination verified 200 on crazzycars.pk on 11 Dec 2026.
  // 19 Dec 2026: per-car "carbon-look" targets are noindex (car tier policy), so these now
  // go to the car's /cars page (or the category when the car has no hub). Never redirect
  // to a noindex page.
  { source: "/hyundai-tucson-2020-2024-white-centre-front-splitter", destination: "/cars/hyundai-tucson-2020-2024", permanent: true },
  { source: "/honda-civic-rebirth-2012-2015-carbon-steering-multimedia-button-trims", destination: "/honda-civic-rebirth-2012-2015-carbon-fiber-multimedia-steering-trims", permanent: true },
  { source: "/blogs/news/top-5-car-modifications-under-pkr-5000-in-pakistan-2024", destination: "/shop", permanent: true },
  { source: "/categories/mud-flaps", destination: "/categories/exterior", permanent: true },
  { source: "/pages/return-refund-policy-1", destination: "/returns-policy", permanent: true },
  { source: "/return-refund-policy-1", destination: "/returns-policy", permanent: true },
  { source: "/products/reverse-bright-light-bulb-24-smd-led-w16w-t15-crazzycars-pk", destination: "/reverse-bright-light-bulb-24-smd-led-w16w-t15-4-pack", permanent: true },
  { source: "/products/reverse-bright-light-bulb-24-smd-led-w16w-t15", destination: "/reverse-bright-light-bulb-24-smd-led-w16w-t15-4-pack", permanent: true },
  { source: "/hyundai-tucson-2020-2024-finned-black-front-splitter", destination: "/cars/hyundai-tucson-2020-2024", permanent: true },
  { source: "/hyundai-tucson-2020-2024-red-centre-front-splitter", destination: "/cars/hyundai-tucson-2020-2024", permanent: true },
  { source: "/hyundai-tucson-2020-2024-red-line-side-skirts-4-piece-set", destination: "/cars/hyundai-tucson-2020-2024", permanent: true },
  { source: "/hyundai-sonata-2020-2024-smooth-black-front-splitter", destination: "/cars/hyundai-sonata-2020-2024", permanent: true },
  { source: "/hyundai-sonata-2020-2024-winged-finned-front-splitter", destination: "/cars/hyundai-sonata-2020-2024", permanent: true },
  { source: "/hyundai-sonata-2020-2024-red-line-side-skirts-4-piece-set", destination: "/cars/hyundai-sonata-2020-2024", permanent: true },
  { source: "/hyundai-sonata-n-line-cut-style-rear-bumper-splitter-pair", destination: "/cars/hyundai-sonata-2020-2024", permanent: true },
  { source: "/hyundai-elantra-2016-2020-white-centre-front-splitter", destination: "/categories/splitters-side-skirts", permanent: true },
  { source: "/hyundai-elantra-2016-2020-black-side-skirts-4-piece-set", destination: "/categories/splitters-side-skirts", permanent: true },
  { source: "/hyundai-elantra-hybrid-2025-present-black-side-skirts-4-piece-set", destination: "/cars/hyundai-elantra-hybrid-2025-present", permanent: true },
  { source: "/hyundai-elantra-hybrid-2025-present-simple-rear-bumper-lip-pair", destination: "/cars/hyundai-elantra-hybrid-2025-present", permanent: true },
  { source: "/toyota-fortuner-diamond-tread-side-steps", destination: "/cars/toyota-fortuner-2020-present", permanent: true },
  { source: "/honda-civic-x-2016-2021-carbon-fiber-tweeter-speaker-covers", destination: "/cars/honda-civic-x-2016-2021", permanent: true },
  { source: "/honda-civic-x-2016-2021-carbon-fiber-center-console-climate-panel-trim", destination: "/cars/honda-civic-x-2016-2021", permanent: true },
  { source: "/honda-civic-rebirth-2012-2015-carbon-fiber-steering-trim-kit", destination: "/honda-civic-rebirth-2012-2015-carbon-fiber-steering-trim", permanent: true },
  { source: "/honda-civic-reborn-2007-2011-forged-carbon-gear-knob-cover", destination: "/honda-civic-reborn-2007-2011-carbon-gear-knob-cover", permanent: true },
  { source: "/honda-civic-reborn-2007-2011-forged-carbon-gear-knob-cover-crazzycars-pk", destination: "/honda-civic-reborn-2007-2011-carbon-gear-knob-cover", permanent: true },
  { source: "/blogs/match-year-variant-order-car-accessories-online-pakistan", destination: "/blogs/car-accessories-returns-wrong-item-pakistan", permanent: true },
  { source: "/blogs/news/follow-crazzycars-pk-on-tiktok-instagram-and-facebook", destination: "/contact", permanent: true },
];

/** Flat product rows (not /cars/ or /categories/) that permanently redirect. */
const FLAT_PRODUCT_REDIRECTS = DELETED_URL_REDIRECTS.filter(
  (r) =>
    !r.source.startsWith("/cars/") &&
    !r.source.startsWith("/categories/") &&
    !r.source.startsWith("/blogs/")
);

/** Flat product slugs that permanently redirect (exclude from listings/feeds/llms). */
export const REDIRECTED_PRODUCT_SLUGS = FLAT_PRODUCT_REDIRECTS.map((r) =>
  r.source.replace(/^\/+/, "").toLowerCase()
);

/** Flat slug → destination path (no leading slash on key). */
const FLAT_MAP = new Map(
  FLAT_PRODUCT_REDIRECTS.map((r) => [r.source.replace(/^\/+/, "").toLowerCase(), r.destination])
);

const PATH_MAP = new Map(
  DELETED_URL_REDIRECTS.map((r) => [r.source.replace(/\/+$/, "").toLowerCase(), r.destination])
);

/**
 * True when `path` is an explicit permanent-redirect source (sitemap / index exclusion).
 * @param {string} path pathname with leading slash
 */
export function isRedirectSourcePath(path) {
  const p = String(path || "").replace(/\/+$/, "").toLowerCase() || "/";
  return PATH_MAP.has(p);
}

/**
 * @param {string} rawSlug flat product slug (no leading slash)
 * @returns {string|null} destination path
 */
export function resolveDeletedFlatSlug(rawSlug) {
  const slug = String(rawSlug || "")
    .trim()
    .replace(/^\/+|\/+$/g, "")
    .toLowerCase();
  if (!slug || slug.includes("/")) return null;
  return FLAT_MAP.get(slug) || null;
}

/**
 * @param {string} pathname request path
 * @returns {string|null} destination path
 */
export function resolveDeletedPath(pathname) {
  const path = String(pathname || "")
    .trim()
    .replace(/\/+$/, "")
    .toLowerCase() || "/";
  return PATH_MAP.get(path) || null;
}
