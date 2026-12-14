/**
 * "Same style for other cars" (SEO audit 10 Dec 2026: 106 sitemap products had no
 * internal links — mostly new splitters / side skirts sold per car).
 *
 * Products in one style family share a slug ending and differ only in the car
 * part at the front, e.g.
 *   hyundai-tucson-2020-2024-carbon-look-batman-front-splitter
 *   hyundai-sonata-2020-2024-carbon-look-batman-front-splitter
 *   hyundai-tucson-hybrid-2025-present-carbon-look-batman-front-splitter
 * The style key is the part after the car's year range ("2020-2024", "2025-present").
 * Keep free of `@/` imports so node:test can load it directly.
 */

export const SAME_STYLE_LIMIT = 8;

/** Style keys too generic to group (would link unrelated products). */
const GENERIC = new Set([
  "body-kit",
  "complete-body-kit",
  "floor-mats",
  "front-grille",
  "side-mirror-cover",
  "trunk-spoiler",
  "key-cover",
]);

const YEAR_OR_PRESENT = /^(?:(?:19|20)\d{2}|present)$/;

/**
 * @param {string} slug product slug
 * @returns {string|null} style key (slug ending after the car's year range), or null
 */
export function styleKeyFromSlug(slug) {
  const tokens = String(slug || "")
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, "")
    .split("-")
    .filter(Boolean);
  let last = -1;
  tokens.forEach((t, i) => {
    if (YEAR_OR_PRESENT.test(t)) last = i;
  });
  // Need a car part with a year before the style, and a style of 3+ words.
  if (last < 2) return null;
  const style = tokens.slice(last + 1);
  if (style.length < 3) return null;
  const key = style.join("-");
  if (GENERIC.has(key)) return null;
  // "body-kit-d1/d2…" number designs per car — D1 on a Civic is not D1 on a Corolla.
  if (/^body-kit-d\d+$/.test(key)) return null;
  return key;
}

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Mongo slug filter for other products in the same style family.
 * @param {string} slug
 * @returns {{ $regex: string } | null}
 */
export function sameStyleSlugFilter(slug) {
  const key = styleKeyFromSlug(slug);
  if (!key) return null;
  return { $regex: `-${escapeRegex(key)}$` };
}

/**
 * Keep only true siblings (same style key — the regex may also match longer
 * endings), drop the product itself, cap at SAME_STYLE_LIMIT.
 * @param {string} slug
 * @param {{ slug: string, name?: string }[]} rows
 */
export function pickSameStyle(slug, rows) {
  const key = styleKeyFromSlug(slug);
  if (!key) return [];
  const self = String(slug || "").toLowerCase();
  const seen = new Set();
  const out = [];
  for (const r of rows || []) {
    const s = String(r?.slug || "").toLowerCase();
    if (!s || s === self || seen.has(s)) continue;
    // Same key, or a slug with no year (e.g. "…-dn8-facelift-<style>") ending in the style.
    const k = styleKeyFromSlug(s);
    if (k !== key && !(k === null && s.endsWith(`-${key}`))) continue;
    seen.add(s);
    out.push(r);
    if (out.length >= SAME_STYLE_LIMIT) break;
  }
  return out;
}

/**
 * Drop tier-2/3 R3 clones from a same-style list (caller supplies predicate to avoid cycles).
 * @param {{ slug: string }[]} rows
 * @param {(row: { slug: string }) => boolean} shouldDrop
 */
export function filterSameStyleRows(rows, shouldDrop) {
  if (typeof shouldDrop !== "function") return rows || [];
  return (rows || []).filter((r) => !shouldDrop(r));
}
