/**
 * Car SEO tiers for R3 per-car clones (Batman + other style families).
 *
 * Tier is keyed by Vehicle / primaryCarSlug (generation the product links to),
 * NOT by the years printed in owner labels or product URL prefixes.
 *
 * Application policy (owner 15 Dec 2026):
 * - Batman carbon set: full SEO system (Tasks 1–12).
 * - Other R3 styles (red / smooth / cut / …): safe subset only —
 *   Tier 2 → noindex,follow + out of sitemaps/feed;
 *   Tier 3 → 301 to that style’s universal parent + delist;
 *   Tier 1 → leave pages as-is for now.
 *
 * Unlisted Batman generations default to tier 2 (see DEFAULT_UNLISTED_TIER).
 */

/** @typedef {1 | 2 | 3} CarTier */

/** When a generation appears on Batman clones but is not in the owner lists. */
export const DEFAULT_UNLISTED_TIER = /** @type {CarTier} */ (2);

/**
 * Tier-3 301s stay off until the owner finishes the Search Console click review
 * of `seo-reports/tier3-urls-*.csv` and removes any keepers from CAR_TIER_MATCHES.
 * Set true in a follow-up commit to enable live redirects.
 */
export const TIER3_REDIRECTS_ENABLED = false;

/**
 * Owner label → primaryCarSlug match table (Task 1 evidence).
 * Match by generationId / primaryCarSlug the products link to.
 */
export const CAR_TIER_MATCHES = Object.freeze([
  // —— Tier 1 ——
  { label: "Honda Civic X 2016-2021", tier: 1, primaryCarSlug: "honda-civic-x-2016-2021" },
  { label: "Civic 11th gen 2022+", tier: 1, primaryCarSlug: "honda-civic-11th-gen-2022-present" },
  { label: "Civic Rebirth 2012-2016", tier: 1, primaryCarSlug: "honda-civic-rebirth-2012-2016" },
  { label: "Civic Reborn 2006-2012", tier: 1, primaryCarSlug: "honda-civic-reborn-2006-2012" },
  {
    label: "Toyota Corolla E170–E210 2014-2026",
    tier: 1,
    primaryCarSlug: "toyota-corolla-e170-2014-2026",
    notes: "Product URL prefix toyota-corolla-e170-2014-2017 maps here",
  },
  {
    label: "Corolla local facelift 2018-2026",
    tier: 1,
    primaryCarSlug: "toyota-corolla-altis-facelift-2018-2026",
  },
  { label: "Corolla 2009-2014", tier: 1, primaryCarSlug: "toyota-corolla-e140-2009-2014" },
  { label: "Honda City 2021-2026", tier: 1, primaryCarSlug: "honda-city-2021-present" },
  { label: "City 2009-2020", tier: 1, primaryCarSlug: "honda-city-classic-2009-2020" },
  {
    label: "Suzuki Alto 2019+",
    tier: 1,
    primaryCarSlug: "suzuki-alto-2020-present",
    notes: "Owner confirmed Alto 2019+ = suzuki-alto-2020-present",
  },
  {
    label: "Swift 2022-2026",
    tier: 1,
    primaryCarSlug: "suzuki-swift-2025-present",
    notes: "Only post-2010/2021 Swift hub; product URLs use 2022-2026 years",
  },
  { label: "Swift 2010-2021", tier: 1, primaryCarSlug: "suzuki-swift-2010-2021" },
  { label: "Toyota Yaris 2020-2024", tier: 1, primaryCarSlug: "toyota-yaris-sedan-2020-2024" },
  { label: "Toyota Aqua 2015-2017", tier: 1, primaryCarSlug: "toyota-aqua-nhp10-2015-2017" },

  // —— Tier 2 ——
  { label: "Kia Sportage 2019-2024", tier: 2, primaryCarSlug: "kia-sportage-2019-2024" },
  { label: "Hyundai Tucson 2020-2024", tier: 2, primaryCarSlug: "hyundai-tucson-2020-2024" },
  {
    label: "Haval H6 (all generations)",
    tier: 2,
    primaryCarSlug: "haval-h6-2021-present",
    notes: "Every H6 gen is tier 2; add further H6 slugs to TIER2_EXTRA_SLUGS if created",
  },
  { label: "Haval Jolion", tier: 2, primaryCarSlug: "haval-jolion-hev-2024-present" },
  {
    label: "Changan Deepal S05",
    tier: 2,
    primaryCarSlug: "deepal-s05-2024-present",
    notes: "make Deepal; slug deepal-s05-2024-present",
  },
  { label: "Toyota Mark X 2004-2009", tier: 2, primaryCarSlug: "toyota-mark-x-2004-1-genx120" },
  {
    label: "Honda Fit 2013-2017",
    tier: 2,
    primaryCarSlug: "honda-fit-gp5-2013-2017",
    notes: "Product URLs use honda-fit-2013-2017; hub slug honda-fit-gp5-2013-2017 (Task 6)",
  },
  { label: "Honda Vezel 2013-2018", tier: 2, primaryCarSlug: "honda-vezel-2013-2018" },
  { label: "Toyota Corolla 2002-2008", tier: 2, primaryCarSlug: "toyota-corolla-e120-2002-2008" },
  { label: "Suzuki Liana 2006-2014", tier: 2, primaryCarSlug: "suzuki-liana-2006-2014" },
  { label: "Suzuki Alto 1000cc 2000-2012", tier: 2, primaryCarSlug: "suzuki-alto-old-2000-2012" },
  { label: "MG HS", tier: 2, primaryCarSlug: "mg-hs-2020-2025" },
  { label: "Changan Oshan X7", tier: 2, primaryCarSlug: "changan-oshanx7-2022-present" },
  {
    label: "Kia Sportage L 2025",
    tier: 2,
    primaryCarSlug: "kia-sportage-l-2025-present",
    notes: "Slug reserved; create vehicle hub if products appear",
  },

  // —— Tier 3 ——
  { label: "Honda Civic 1994-1995", tier: 3, primaryCarSlug: "honda-civic-eg-1994-1995" },
  { label: "Honda Civic 1996-2000", tier: 3, primaryCarSlug: "honda-civic-ek-1996-2000" },
  { label: "Honda Civic 2001-2005", tier: 3, primaryCarSlug: "honda-civic-es-2001-2005" },
  { label: "Honda City 1997-2000", tier: 3, primaryCarSlug: "honda-city-sx8-1997-2000" },
  { label: "Honda City 2000-2003", tier: 3, primaryCarSlug: "honda-city-sx8-facelift-2000-2003" },
  { label: "Honda City 2003-2006", tier: 3, primaryCarSlug: "honda-city-gd-2003-2006" },
  { label: "Honda City 2006-2009", tier: 3, primaryCarSlug: "honda-city-gd-facelift-2006-2009" },
  { label: "Corolla Indus shape", tier: 3, primaryCarSlug: "toyota-corolla-e100-indus" },
  { label: "Corolla E210 import", tier: 3, primaryCarSlug: "toyota-corolla-e210-asian-import" },
  { label: "Hyundai Elantra 2016-2020", tier: 3, primaryCarSlug: "hyundai-elantra-ad-2016-2020" },
  {
    label: "Elantra Hybrid 2025",
    tier: 3,
    primaryCarSlug: "hyundai-elantra-hybrid-2025-present",
  },
  { label: "Sonata 2020-2024", tier: 3, primaryCarSlug: "hyundai-sonata-2020-2024" },
  {
    label: "Sonata facelift",
    tier: 3,
    primaryCarSlug: "hyundai-sonata-n-line-2021-present",
  },
  {
    label: "Tucson Hybrid 2025",
    tier: 3,
    primaryCarSlug: "hyundai-tucson-hybrid-2025-present",
  },
  {
    label: "Santa Fe Hybrid",
    tier: 3,
    primaryCarSlug: "hyundai-santa-fe-hybrid-tm-facelift",
  },
  { label: "Kia Sorento UM", tier: 3, primaryCarSlug: "kia-sorento-um-third-generation" },
  { label: "Kia Sorento 2021-2024", tier: 3, primaryCarSlug: "kia-sorento-2021-2024" },
  {
    label: "Kia Sorento HEV 2025",
    tier: 3,
    primaryCarSlug: "kia-sorento-hev-2025-present",
  },
  { label: "Jaecoo J5", tier: 3, primaryCarSlug: "jaecoo-j5-hev-premium-2026" },
  { label: "Jaecoo J7", tier: 3, primaryCarSlug: "jaecoo-j7-shsp-premium-2025-present" },
  {
    label: "Nissan X-Trail",
    tier: 3,
    primaryCarSlug: "nissan-x-trail",
    notes: "Tier 3; create/alias hub slug when products exist",
  },
]);

/** Extra H6 / Sportage L / etc. slugs that share the same tier as the listed row. */
export const TIER2_EXTRA_SLUGS = Object.freeze([
  // Future Haval H6 generation hubs — all stay tier 2.
]);

/**
 * SEO style-family keys (slug endings from lib/styleFamily.mjs styleKeyFromSlug).
 * Batman = full system; other R3 families = safe subset only.
 */
export const STYLE_FAMILY_DEFS = Object.freeze({
  batman: Object.freeze({
    id: "batman",
    apply: "full",
    label: "Batman carbon",
    styleKeys: Object.freeze([
      "carbon-look-batman-front-splitter",
      "carbon-look-batman-rear-splitter-pair",
      "carbon-look-side-skirts",
    ]),
    /** Universal parent product slug per style key (301 target for tier 3). */
    parentsByStyleKey: Object.freeze({
      "carbon-look-batman-front-splitter": "car-front-bumper-splitter-abs-plastic-3pcs",
      "carbon-look-batman-rear-splitter-pair": "carbon-look-batman-rear-splitter-pair",
      "carbon-look-side-skirts": "carbon-look-side-skirts-batman-winglet-pair",
    }),
    parentArticleNos: Object.freeze(["CC-0203", "CC-UNI-EXT-RBS-CF-BAT", "CC-UNI-EXT-SSK-CF-BAT"]),
  }),
  "front-red": Object.freeze({
    id: "front-red",
    apply: "safe",
    label: "Red-centre front splitter",
    styleKeys: Object.freeze(["red-centre-front-splitter"]),
    parentsByStyleKey: Object.freeze({
      "red-centre-front-splitter": "car-front-bumper-splitter-abs-plastic-4pcs",
    }),
    parentArticleNos: Object.freeze(["CC-UNI-EXT-FBL-4PC-BK"]),
  }),
  "front-smooth": Object.freeze({
    id: "front-smooth",
    apply: "safe",
    label: "Smooth black front splitter",
    styleKeys: Object.freeze(["smooth-black-front-splitter"]),
    parentsByStyleKey: Object.freeze({
      "smooth-black-front-splitter": "universal-front-splitter-style-4-gloss-black-canard-3pcs",
    }),
    parentArticleNos: Object.freeze(["CC-0030"]),
  }),
  "front-finned": Object.freeze({
    id: "front-finned",
    apply: "safe",
    label: "Finned black front splitter",
    styleKeys: Object.freeze(["finned-black-front-splitter"]),
    parentsByStyleKey: Object.freeze({
      // Physical parent is the Civic Rebirth spike listing (CC-0076); clones link stock there.
      "finned-black-front-splitter": "honda-civic-rebirth-2012-2016-front-spike-splitter-canard-3pcs",
    }),
    parentArticleNos: Object.freeze(["CC-0076"]),
  }),
  "front-white": Object.freeze({
    id: "front-white",
    apply: "safe",
    label: "White-centre front splitter",
    styleKeys: Object.freeze(["white-centre-front-splitter"]),
    // No dedicated universal parent in feed — Task 2 must confirm before enabling 301s.
    parentsByStyleKey: Object.freeze({
      "white-centre-front-splitter": "",
    }),
    parentArticleNos: Object.freeze([]),
  }),
  "front-winged": Object.freeze({
    id: "front-winged",
    apply: "safe",
    label: "Winged finned front splitter",
    styleKeys: Object.freeze(["winged-finned-front-splitter"]),
    parentsByStyleKey: Object.freeze({
      "winged-finned-front-splitter": "",
    }),
    parentArticleNos: Object.freeze([]),
  }),
  "side-red": Object.freeze({
    id: "side-red",
    apply: "safe",
    label: "Red-line side skirts",
    styleKeys: Object.freeze(["red-line-side-skirts-4-piece-set", "red-line-side-skirts-4pcs"]),
    parentsByStyleKey: Object.freeze({
      "red-line-side-skirts-4-piece-set": "side-skirts-red-lip-abs-plastic-side-skirt-kit-4-pcs-copy",
      "red-line-side-skirts-4pcs": "side-skirts-red-lip-abs-plastic-side-skirt-kit-4-pcs-copy",
    }),
    parentArticleNos: Object.freeze(["CC-0184"]),
  }),
  "side-black": Object.freeze({
    id: "side-black",
    apply: "safe",
    label: "Black side skirts",
    styleKeys: Object.freeze(["black-side-skirts-4-piece-set", "black-side-skirts-4pcs"]),
    parentsByStyleKey: Object.freeze({
      "black-side-skirts-4-piece-set": "car-side-splitter-abs-plastic-4pcs",
      "black-side-skirts-4pcs": "car-side-splitter-abs-plastic-4pcs",
    }),
    parentArticleNos: Object.freeze(["CC-0205"]),
  }),
  "rear-cut": Object.freeze({
    id: "rear-cut",
    apply: "safe",
    label: "Cut-style rear bumper splitter",
    styleKeys: Object.freeze(["cut-style-rear-bumper-splitter-pair"]),
    parentsByStyleKey: Object.freeze({
      "cut-style-rear-bumper-splitter-pair": "car-rear-bumper-splitter-cut-style-universal",
    }),
    parentArticleNos: Object.freeze(["CC-0204"]),
  }),
  "rear-simple": Object.freeze({
    id: "rear-simple",
    apply: "safe",
    label: "Simple rear bumper lip",
    styleKeys: Object.freeze(["simple-rear-bumper-lip-pair"]),
    parentsByStyleKey: Object.freeze({
      "simple-rear-bumper-lip-pair": "car-rear-bumper-splitter-simple-universal",
    }),
    parentArticleNos: Object.freeze(["CC-0206"]),
  }),
});

/**
 * Product URL prefixes (years in slug) → primaryCarSlug used on the Vehicle / import map.
 * Prefer `product.primaryCarSlug` at runtime; this is a fallback for slug-only resolution.
 */
export const PRODUCT_PREFIX_TO_CAR_SLUG = Object.freeze({
  "honda-civic-x-2016-2021": "honda-civic-x-2016-2021",
  "honda-civic-11th-gen-2022-present": "honda-civic-11th-gen-2022-present",
  "honda-civic-rebirth-2012-2016": "honda-civic-rebirth-2012-2016",
  "honda-civic-reborn-2006-2012": "honda-civic-reborn-2006-2012",
  "honda-civic-eg-1994-1995": "honda-civic-eg-1994-1995",
  "honda-civic-6th-gen-1996-2000": "honda-civic-ek-1996-2000",
  "honda-civic-es-2001-2005": "honda-civic-es-2001-2005",
  "honda-city-2021-2026": "honda-city-2021-present",
  "honda-city-gm-2009-2020": "honda-city-classic-2009-2020",
  "honda-city-sx8-1997-2000": "honda-city-sx8-1997-2000",
  "honda-city-sx8-facelift-2000-2003": "honda-city-sx8-facelift-2000-2003",
  "honda-city-gd-2003-2006": "honda-city-gd-2003-2006",
  "honda-city-gd-facelift-2006-2009": "honda-city-gd-facelift-2006-2009",
  "honda-fit-2013-2017": "honda-fit-gp5-2013-2017",
  "honda-vezel-ru-2013-2018": "honda-vezel-2013-2018",
  "toyota-corolla-e170-2014-2017": "toyota-corolla-e170-2014-2026",
  "toyota-corolla-local-facelift-2018-2026": "toyota-corolla-altis-facelift-2018-2026",
  "toyota-corolla-e140-2009-2014": "toyota-corolla-e140-2009-2014",
  "toyota-corolla-e120-2002-2008": "toyota-corolla-e120-2002-2008",
  "toyota-corolla-e100-indus-shape": "toyota-corolla-e100-indus",
  "toyota-corolla-e210-asian-import": "toyota-corolla-e210-asian-import",
  "toyota-aqua-nhp10-2015-2017-facelift": "toyota-aqua-nhp10-2015-2017",
  "toyota-yaris-2020-2024-pre-facelift": "toyota-yaris-sedan-2020-2024",
  "toyota-mark-x-x120-2004-2009": "toyota-mark-x-2004-1-genx120",
  "suzuki-alto-ha36-2019-present": "suzuki-alto-2020-present",
  "suzuki-alto-1000-cc-2000-2012": "suzuki-alto-old-2000-2012",
  "suzuki-swift-2022-2026": "suzuki-swift-2025-present",
  "suzuki-swift-2010-2021": "suzuki-swift-2010-2021",
  "suzuki-liana-2006-2014": "suzuki-liana-2006-2014",
  "kia-sportage-2019-2024": "kia-sportage-2019-2024",
  "kia-sorento-um-third-generation": "kia-sorento-um-third-generation",
  "hyundai-tucson-2020-2024": "hyundai-tucson-2020-2024",
  "hyundai-tucson-hybrid-2025-present": "hyundai-tucson-hybrid-2025-present",
  "hyundai-elantra-2016-2020": "hyundai-elantra-ad-2016-2020",
  "hyundai-elantra-hybrid-2025-present": "hyundai-elantra-hybrid-2025-present",
  "hyundai-sonata-2020-2024": "hyundai-sonata-2020-2024",
  "hyundai-sonata-dn8-facelift": "hyundai-sonata-n-line-2021-present",
  "hyundai-santa-fe-hybrid-tm-facelift": "hyundai-santa-fe-hybrid-tm-facelift",
  "haval-h6-2025-2026": "haval-h6-2021-present",
  "haval-jolion-2024-2026": "haval-jolion-hev-2024-present",
  "deepal-s05-2025-2026": "deepal-s05-2024-present",
  "jaecoo-j5-premium-2026": "jaecoo-j5-hev-premium-2026",
  "jaecoo-j7-premium-2025-2026": "jaecoo-j7-shsp-premium-2025-present",
});

function buildSlugTierMap() {
  /** @type {Map<string, CarTier>} */
  const map = new Map();
  for (const row of CAR_TIER_MATCHES) {
    const slug = String(row.primaryCarSlug || "")
      .trim()
      .toLowerCase();
    if (!slug) continue;
    if (map.has(slug) && map.get(slug) !== row.tier) {
      throw new Error(`carTiers: conflicting tier for ${slug}`);
    }
    map.set(slug, /** @type {CarTier} */ (row.tier));
  }
  for (const slug of TIER2_EXTRA_SLUGS) {
    map.set(String(slug).toLowerCase(), 2);
  }
  return map;
}

const SLUG_TIER = buildSlugTierMap();

function buildStyleKeyIndex() {
  /** @type {Map<string, (typeof STYLE_FAMILY_DEFS)[string]>} */
  const map = new Map();
  for (const fam of Object.values(STYLE_FAMILY_DEFS)) {
    for (const key of fam.styleKeys) {
      map.set(key, fam);
    }
  }
  return map;
}

const STYLE_KEY_TO_FAMILY = buildStyleKeyIndex();

/** All primaryCarSlugs in tier 1 / 2 / 3 (explicit lists). */
export const TIER1_CAR_SLUGS = Object.freeze(
  [...SLUG_TIER.entries()].filter(([, t]) => t === 1).map(([s]) => s).sort()
);
export const TIER2_CAR_SLUGS = Object.freeze(
  [...SLUG_TIER.entries()].filter(([, t]) => t === 2).map(([s]) => s).sort()
);
export const TIER3_CAR_SLUGS = Object.freeze(
  [...SLUG_TIER.entries()].filter(([, t]) => t === 3).map(([s]) => s).sort()
);

/**
 * Longest-prefix match: product slug → primaryCarSlug.
 * Prefer `product.primaryCarSlug` when present.
 * @param {string | null | undefined} productSlug
 * @returns {string | null}
 */
export function carSlugFromProductSlug(productSlug) {
  const slug = String(productSlug || "")
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, "");
  if (!slug) return null;
  let best = "";
  let car = null;
  for (const [prefix, carSlug] of Object.entries(PRODUCT_PREFIX_TO_CAR_SLUG)) {
    if (slug === prefix || slug.startsWith(`${prefix}-`)) {
      if (prefix.length > best.length) {
        best = prefix;
        car = carSlug;
      }
    }
  }
  return car;
}

/**
 * @param {string | null | undefined} primaryCarSlug
 * @param {{ defaultUnlisted?: CarTier | null }} [opts]
 *   defaultUnlisted: tier when slug is unknown. Pass `null` to return null instead of defaulting.
 * @returns {CarTier | null}
 */
export function tierForCarSlug(primaryCarSlug, opts = {}) {
  const slug = String(primaryCarSlug || "")
    .trim()
    .toLowerCase();
  if (!slug) return null;
  if (SLUG_TIER.has(slug)) return SLUG_TIER.get(slug) ?? null;
  if (opts.defaultUnlisted === null) return null;
  return opts.defaultUnlisted === undefined ? DEFAULT_UNLISTED_TIER : opts.defaultUnlisted;
}

/**
 * @param {string | null | undefined} styleKey from styleKeyFromSlug
 */
export function styleFamilyForKey(styleKey) {
  const key = String(styleKey || "")
    .trim()
    .toLowerCase();
  if (!key) return null;
  return STYLE_KEY_TO_FAMILY.get(key) || null;
}

/**
 * Universal parent slug for a style key (tier-3 redirect target).
 * @param {string | null | undefined} styleKey
 */
export function parentSlugForStyleKey(styleKey) {
  const fam = styleFamilyForKey(styleKey);
  if (!fam) return null;
  const key = String(styleKey || "")
    .trim()
    .toLowerCase();
  const parent = fam.parentsByStyleKey?.[key];
  return parent ? String(parent) : null;
}

/**
 * Whether this style family gets the full Batman SEO system.
 * @param {string | null | undefined} styleKey
 */
export function isFullSeoStyle(styleKey) {
  const fam = styleFamilyForKey(styleKey);
  return fam?.apply === "full";
}

/**
 * Whether safe-subset rules apply (tier 2 noindex / tier 3 301) for non-Batman R3.
 * @param {string | null | undefined} styleKey
 */
export function isSafeSubsetStyle(styleKey) {
  const fam = styleFamilyForKey(styleKey);
  return fam?.apply === "safe";
}

/**
 * Resolve SEO application mode for a per-car clone.
 * @returns {{
 *   tier: CarTier | null,
 *   family: object | null,
 *   apply: 'full' | 'safe' | 'none',
 *   unlistedDefault: boolean,
 * }}
 */
export function resolveCarTierPolicy({ primaryCarSlug, styleKey } = {}) {
  const fam = styleFamilyForKey(styleKey);
  const known = tierForCarSlug(primaryCarSlug, { defaultUnlisted: null });
  const unlistedDefault = known == null && Boolean(primaryCarSlug);
  const tier = known ?? (unlistedDefault ? DEFAULT_UNLISTED_TIER : null);
  return {
    tier,
    family: fam,
    apply: fam?.apply || "none",
    unlistedDefault,
  };
}
