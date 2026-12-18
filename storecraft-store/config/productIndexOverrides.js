/**
 * Owner decisions per product page (19 Dec 2026), on top of the car-tier policy.
 *
 * SITEMAP_FORCE: priced, in stock, open to Google, but marked "hidden from listings"
 *   (fitting drawings). Owner: list them in the sitemap anyway.
 * NOINDEX: diamond-tread side steps with no orders yet. "noindex, follow", out of
 *   sitemaps and out of "same style for other cars" lists. Nothing redirects to them.
 *   Move a slug out of this list once it has an order.
 */
export const PRODUCT_SITEMAP_FORCE = Object.freeze([
  "civic-es-smooth-body-kit",
  "civic-es-arched-spoiler",
  "civic-es-low-spoiler-brake-lens",
]);

export const PRODUCT_NOINDEX = Object.freeze([
  "kia-sorento-um-diamond-tread-side-steps",
  "kia-sorento-hev-diamond-tread-side-steps",
  "hyundai-tucson-hybrid-diamond-tread-side-steps",
  "jaecoo-j7-diamond-tread-side-steps",
  "hyundai-santa-fe-hybrid-diamond-tread-side-steps",
]);

const NOINDEX_SET = new Set(PRODUCT_NOINDEX);
const FORCE_SET = new Set(PRODUCT_SITEMAP_FORCE);

const slugOf = (p) => String(typeof p === "string" ? p : p?.slug || "").trim().toLowerCase();

export function isOwnerNoindexProduct(p) {
  return NOINDEX_SET.has(slugOf(p));
}

export function isOwnerSitemapForcedProduct(p) {
  return FORCE_SET.has(slugOf(p));
}
