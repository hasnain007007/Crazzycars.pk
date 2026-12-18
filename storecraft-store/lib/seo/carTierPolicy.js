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
import { isOwnerNoindexProduct } from "../../config/productIndexOverrides.js";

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
 * Weak tier-1 Batman pages (no on-car photo / no fits years) are also delisted.
 */
export function shouldDelistFromDiscovery(productOrSlug) {
  if (isOwnerNoindexProduct(productOrSlug)) return true;
  const pol = policyForProduct(productOrSlug);
  if (pol.action === "redirect" || pol.tier === 3) return true;
  if (pol.action === "noindex") return true;
  if (pol.apply === "full" && pol.tier === 1 && isWeakTier1Product(productOrSlug)) return true;
  return false;
}

/**
 * Batman (full SEO) tier-1 per-car PDP — belongs in sitemap-per-car.xml only,
 * not the main products sitemap. Excludes universal parents and weak T1.
 */
export function isTier1PerCarSitemapProduct(productOrSlug) {
  const pol = policyForProduct(productOrSlug);
  if (pol.apply !== "full" || pol.tier !== 1 || pol.action !== "index") return false;
  if (isWeakTier1Product(productOrSlug)) return false;
  const slug =
    typeof productOrSlug === "string"
      ? productOrSlug
      : String(productOrSlug?.slug || "").trim();
  const parent = pol.parentSlug;
  if (parent && parent === slug) return false; // universal main
  return Boolean(pol.primaryCarSlug || carSlugFromProductSlug(slug));
}

/**
 * Internal SEO link lists (Complete the set / Same style / Choose your car):
 * keep tier 1 + tier 2; drop tier 3. Does not use sitemap delist (tier 2 stays linkable).
 */
export function allowInternalSeoLink(productOrSlug) {
  if (isOwnerNoindexProduct(productOrSlug)) return false;
  const pol = policyForProduct(productOrSlug);
  if (!pol.tier || pol.tier === 3) return false;
  if (pol.apply !== "full" && pol.apply !== "safe") return false;
  return pol.tier === 1 || pol.tier === 2;
}

/**
 * Merchant feed exclusion (Task 12 / J1).
 * Tier 3 always out. Tier 2 out until a real on-car / media photo exists.
 * Weak tier-1 Batman (no photo / no fits) out. Other products unchanged.
 */
export function shouldExcludeFromMerchantFeed(productOrSlug) {
  if (isOwnerNoindexProduct(productOrSlug)) return true;
  const pol = policyForProduct(productOrSlug);
  if (pol.action === "redirect" || pol.tier === 3) return true;
  if (pol.apply === "full" || pol.apply === "safe") {
    if (pol.tier === 2) {
      if (typeof productOrSlug === "string") return true;
      return !productHasOnCarPhoto(productOrSlug);
    }
    if (pol.apply === "full" && pol.tier === 1 && isWeakTier1Product(productOrSlug)) {
      return true;
    }
  }
  return false;
}

/** item_group_id for R3 clones = universal parent slug (or article when present). */
export function merchantItemGroupId(productOrSlug) {
  const pol = policyForProduct(productOrSlug);
  if (!pol.parentSlug) return "";
  const slug =
    typeof productOrSlug === "string"
      ? productOrSlug
      : String(productOrSlug?.slug || "").trim();
  if (!slug || slug === pol.parentSlug) return "";
  // Clones share the main product's group id (parent slug).
  return pol.parentSlug;
}

/** True when product has year fitment (compatibleVehicles / cars / VC rows / primaryCarSlug). */
export function productHasFitsYears(product) {
  if (!product || typeof product === "string") {
    // Slug-only: primaryCarSlug from prefix counts as fits years for policy checks.
    return Boolean(carSlugFromProductSlug(product));
  }
  if (String(product.primaryCarSlug || "").trim()) return true;
  if (Array.isArray(product.compatibleVehicles) && product.compatibleVehicles.length > 0) return true;
  const cars = Array.isArray(product.compatibleCars) ? product.compatibleCars : [];
  if (cars.some((c) => Number(c?.yearFrom) > 0 || Number(c?.yearTo) > 0)) return true;
  const vc = product.vehicleCompatibility?.vehicles;
  if (Array.isArray(vc) && vc.some((v) => Number(v?.yearFrom) > 0 || Number(v?.yearTo) > 0)) return true;
  return Boolean(carSlugFromProductSlug(product.slug));
}

/**
 * On-car photo for tier-1 demotion: any non-empty onCarPreviews image, or a media
 * image that is not marked placeholder. AI previews still count (owner: keep T1 indexed).
 */
export function productHasOnCarPhoto(product) {
  if (!product || typeof product === "string") return true; // unknown → do not demote on slug alone
  const previews = Array.isArray(product.onCarPreviews) ? product.onCarPreviews : [];
  if (previews.some((p) => String(p?.image || "").trim())) return true;
  const media = Array.isArray(product.media?.images) ? product.media.images : [];
  if (media.some((im) => im?.isPlaceholder !== true && String(im?.url || "").trim())) return true;
  const images = Array.isArray(product.images) ? product.images : [];
  if (images.some((im) => String(im?.url || im || "").trim())) return true;
  return false;
}

/** Tier-1 Batman only: demote when missing on-car photo OR missing fits years. */
export function isWeakTier1Product(productOrSlug) {
  const pol = policyForProduct(productOrSlug);
  if (pol.apply !== "full" || pol.tier !== 1) return false;
  if (typeof productOrSlug === "string") {
    // Slug-only path cannot see photos — never demote without a product doc.
    return false;
  }
  return !productHasFitsYears(productOrSlug) || !productHasOnCarPhoto(productOrSlug);
}

/**
 * Robots for a product PDP. null = leave existing metadata logic alone (other-style T1).
 * @returns {{ index: boolean, follow: boolean } | null}
 */
export function robotsForProduct(productOrSlug) {
  if (isOwnerNoindexProduct(productOrSlug)) return { index: false, follow: true };
  const pol = policyForProduct(productOrSlug);
  if (pol.action === "noindex") return { index: false, follow: true };
  if (pol.action === "redirect") return { index: false, follow: true };
  if (pol.apply === "full" && pol.tier === 1) {
    if (isWeakTier1Product(productOrSlug)) return { index: false, follow: true };
    return { index: true, follow: true };
  }
  // Other-style tier 1: unchanged (caller keeps current robots).
  if (pol.apply === "safe" && pol.tier === 1) return null;
  if (pol.apply === "none") return null;
  return null;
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
