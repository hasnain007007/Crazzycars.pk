/**
 * Runtime helpers for car-tier SEO (config/carTiers.js).
 * Keep free of Mongo so middleware / sitemap / feed can import safely.
 */
import {
  carSlugFromProductSlug,
  isFullSeoStyle,
  isSafeSubsetStyle,
  parentSlugForStyleKey,
  resolveCarTierPolicy,
  STYLE_FAMILY_DEFS,
  styleFamilyForKey,
  tierForCarSlug,
  TIER1_CAR_SLUGS,
  TIER2_CAR_SLUGS,
  TIER3_CAR_SLUGS,
} from "../../config/carTiers.js";
import { styleKeyFromSlug } from "../styleFamily.mjs";

const STYLE_KEYS_LONGEST_FIRST = Object.values(STYLE_FAMILY_DEFS)
  .flatMap((f) => f.styleKeys)
  .sort((a, b) => b.length - a.length);

/**
 * styleKeyFromSlug plus suffix fallback for yearless hubs (Indus, DN8 facelift, …).
 * @param {string | null | undefined} slug
 */
export function resolveStyleKey(slug) {
  const parsed = styleKeyFromSlug(slug);
  if (parsed && styleFamilyForKey(parsed)) return parsed;
  const s = String(slug || "")
    .trim()
    .toLowerCase();
  for (const key of STYLE_KEYS_LONGEST_FIRST) {
    if (s === key || s.endsWith(`-${key}`)) return key;
  }
  return parsed || null;
}

/**
 * Resolve car slug from a product document or plain slug string.
 * @param {{ primaryCarSlug?: string, slug?: string } | string | null | undefined} productOrSlug
 */
export function resolvePrimaryCarSlug(productOrSlug) {
  if (productOrSlug == null) return null;
  if (typeof productOrSlug === "string") {
    return carSlugFromProductSlug(productOrSlug) || null;
  }
  const stored = String(productOrSlug.primaryCarSlug || "")
    .trim()
    .toLowerCase();
  if (stored) return stored;
  return carSlugFromProductSlug(productOrSlug.slug);
}

/**
 * Full policy for one product (or slug).
 * @param {{ primaryCarSlug?: string, slug?: string } | string | null | undefined} productOrSlug
 */
export function policyForProduct(productOrSlug) {
  const slug =
    typeof productOrSlug === "string"
      ? productOrSlug
      : String(productOrSlug?.slug || "").trim();
  const styleKey = resolveStyleKey(slug);
  const primaryCarSlug = resolvePrimaryCarSlug(productOrSlug);
  const base = resolveCarTierPolicy({ primaryCarSlug, styleKey });
  const parentSlug = parentSlugForStyleKey(styleKey);

  /** @type {'index' | 'noindex' | 'redirect' | 'unchanged'} */
  let action = "unchanged";
  if (base.apply === "full") {
    if (base.tier === 3) action = "redirect";
    else if (base.tier === 2) action = "noindex";
    else if (base.tier === 1) action = "index";
  } else if (base.apply === "safe") {
    // Other R3 styles: tier 2/3 safe rules only; tier 1 left alone.
    if (base.tier === 3) action = "redirect";
    else if (base.tier === 2) action = "noindex";
    else action = "unchanged";
  }

  /** null = leave current sitemap/feed behaviour (tier-1 other styles). */
  let includeInSitemap = /** @type {boolean | null} */ (null);
  let includeInFeed = /** @type {boolean | null} */ (null);
  if (action === "redirect" || action === "noindex") {
    includeInSitemap = false;
    includeInFeed = false;
  } else if (action === "index") {
    includeInSitemap = true;
    // Tier-2 Batman with real photo may still enter the feed in Task 12.
    includeInFeed = true;
  }

  return {
    ...base,
    styleKey,
    primaryCarSlug,
    parentSlug,
    action,
    redirectTarget: action === "redirect" && parentSlug ? `/${parentSlug}` : null,
    includeInSitemap,
    includeInFeed,
  };
}

/**
 * Delist from sitemaps / merchant feed / related blocks.
 * Tier 3 always; tier 2 when policy says noindex (Batman full + other-style safe).
 */
export function shouldDelistFromDiscovery(productOrSlug) {
  const pol = policyForProduct(productOrSlug);
  if (pol.action === "redirect" || pol.tier === 3) return true;
  if (pol.action === "noindex") return true;
  return false;
}

export {
  carSlugFromProductSlug,
  isFullSeoStyle,
  isSafeSubsetStyle,
  parentSlugForStyleKey,
  resolveCarTierPolicy,
  styleFamilyForKey,
  styleKeyFromSlug,
  tierForCarSlug,
  TIER1_CAR_SLUGS,
  TIER2_CAR_SLUGS,
  TIER3_CAR_SLUGS,
};
