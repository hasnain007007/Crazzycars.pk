/**
 * Task 5 helpers: Choose your car / Complete the set / vehicle splitter row.
 */
import {
  PRODUCT_PREFIX_TO_CAR_SLUG,
  STYLE_FAMILY_DEFS,
  TIER1_CAR_SLUGS,
  parentSlugForStyleKey,
} from "../../config/carTiers.js";
import {
  allowInternalSeoLink,
  carSlugFromProductSlug,
  isFullSeoStyle,
  policyForProduct,
  resolvePrimaryCarSlug,
  resolveStyleKey,
  tierForCarSlug,
} from "./carTierPolicy.js";
import { sameStyleSlugFilter } from "../styleFamily.mjs";

const BATMAN = STYLE_FAMILY_DEFS.batman;

/** Reverse map: primaryCarSlug → product URL prefixes. */
export function productPrefixesForCarSlug(carSlug) {
  const want = String(carSlug || "")
    .trim()
    .toLowerCase();
  if (!want) return [];
  return Object.entries(PRODUCT_PREFIX_TO_CAR_SLUG)
    .filter(([, c]) => c === want)
    .map(([prefix]) => prefix);
}

/** Product slug prefix before the style key (e.g. honda-civic-x-2016-2021). */
export function carPrefixFromProductSlug(slug) {
  const styleKey = resolveStyleKey(slug);
  if (!styleKey) return null;
  const s = String(slug || "")
    .trim()
    .toLowerCase();
  const suffix = `-${styleKey}`;
  if (!s.endsWith(suffix)) return null;
  return s.slice(0, -suffix.length) || null;
}

/**
 * Sibling Batman piece slugs for the same car (Complete the set).
 * @returns {string[]} candidate slugs excluding self
 */
export function completeTheSetCandidateSlugs(slug) {
  const styleKey = resolveStyleKey(slug);
  if (!isFullSeoStyle(styleKey)) return [];
  const prefix = carPrefixFromProductSlug(slug);
  if (!prefix) return [];
  const self = String(slug || "")
    .trim()
    .toLowerCase();
  return BATMAN.styleKeys
    .filter((k) => k !== styleKey)
    .map((k) => `${prefix}-${k}`)
    .filter((s) => s !== self);
}

/** True when this product is a Batman universal parent (main). */
export function isBatmanMainProduct(productOrSlug) {
  const slug =
    typeof productOrSlug === "string"
      ? productOrSlug
      : String(productOrSlug?.slug || "").trim();
  const styleKey = resolveStyleKey(slug);
  if (!isFullSeoStyle(styleKey)) return false;
  const parent = parentSlugForStyleKey(styleKey);
  return parent && parent === slug;
}

/** Candidate slugs for front/skirts/rear on a vehicle hub. */
export function vehicleBatmanCandidateSlugs(carSlug) {
  const prefixes = productPrefixesForCarSlug(carSlug);
  if (!prefixes.length) {
    // Fallback: car slug itself as prefix (when product years match hub).
    prefixes.push(String(carSlug || "").trim().toLowerCase());
  }
  const out = [];
  for (const prefix of prefixes) {
    for (const key of BATMAN.styleKeys) {
      out.push(`${prefix}-${key}`);
    }
  }
  return [...new Set(out)];
}

export {
  allowInternalSeoLink,
  sameStyleSlugFilter,
  policyForProduct,
  resolvePrimaryCarSlug,
  resolveStyleKey,
  tierForCarSlug,
  TIER1_CAR_SLUGS,
  BATMAN,
};
