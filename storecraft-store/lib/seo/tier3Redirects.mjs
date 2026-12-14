/**
 * Tier-3 per-car clone → universal parent redirects (301).
 * Gated by TIER3_REDIRECTS_ENABLED in config/carTiers.js.
 */
import {
  TIER3_REDIRECTS_ENABLED,
  STYLE_FAMILY_DEFS,
  carSlugFromProductSlug,
  parentSlugForStyleKey,
  resolveCarTierPolicy,
  styleFamilyForKey,
} from "../../config/carTiers.js";
import { styleKeyFromSlug } from "../styleFamily.mjs";

const STYLE_KEYS_LONGEST_FIRST = Object.values(STYLE_FAMILY_DEFS)
  .flatMap((f) => f.styleKeys)
  .sort((a, b) => b.length - a.length);

function resolveStyleKeyLocal(slug) {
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
 * @param {string} pathname e.g. "/honda-civic-eg-…-front-splitter"
 * @returns {string | null} destination path with leading slash, or null
 */
export function resolveTier3RedirectPath(pathname) {
  if (!TIER3_REDIRECTS_ENABLED) return null;
  const raw = String(pathname || "")
    .trim()
    .toLowerCase()
    .replace(/\/+$/, "");
  const slug = raw.startsWith("/") ? raw.slice(1) : raw;
  if (!slug || slug.includes("/")) return null;

  const styleKey = resolveStyleKeyLocal(slug);
  if (!styleKey) return null;
  const primaryCarSlug = carSlugFromProductSlug(slug);
  const { tier, apply } = resolveCarTierPolicy({ primaryCarSlug, styleKey });
  if (tier !== 3) return null;
  if (apply !== "full" && apply !== "safe") return null;

  const parent = parentSlugForStyleKey(styleKey);
  if (!parent || parent === slug) return null;
  return `/${parent}`;
}

export function tier3RedirectsEnabled() {
  return TIER3_REDIRECTS_ENABLED === true;
}

/**
 * True when a product slug is a tracked R3 per-car clone on a tier-3 car.
 * Used to delist from sitemaps / feed / related links (independent of redirect flag).
 */
export function isTier3PerCarSlug(slug) {
  const styleKey = resolveStyleKeyLocal(slug);
  if (!styleKey) return false;
  const primaryCarSlug = carSlugFromProductSlug(slug);
  const { tier, apply } = resolveCarTierPolicy({ primaryCarSlug, styleKey });
  return tier === 3 && (apply === "full" || apply === "safe");
}
