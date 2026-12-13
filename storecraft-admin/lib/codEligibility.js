/**
 * Keep in sync with storecraft-store/lib/codEligibility.js
 * (admin and store Coolify apps do not share a package).
 */

const BODY_KIT_RE = /body[-_\s]?kits?\b/i;
const UNDERBODY_RE = /under[\s-]?body/i;
const BODY_KIT_CATEGORY_SLUGS = new Set(["body-kits-extensions", "body-kits", "body-kit"]);

function textBlob(product) {
  if (!product || typeof product !== "object") return String(product || "");
  return [product.name, product.slug, product.handle, product.title].filter(Boolean).join(" ");
}

export function isBodyKitProduct(product) {
  const text = textBlob(product);
  if (!text && !product?.categories) return false;
  if (UNDERBODY_RE.test(text)) return false;
  if (BODY_KIT_RE.test(text)) return true;

  const cats = Array.isArray(product?.categories) ? product.categories : [];
  for (const c of cats) {
    const slug = String(c?.slug || c || "").toLowerCase();
    if (BODY_KIT_CATEGORY_SLUGS.has(slug)) return true;
  }
  return false;
}

export function productAllowsCod(product) {
  if (!product || typeof product !== "object") return true;
  if (product.codEligible === false) return false;
  if (product.codEnabled === false) return false;
  if (isBodyKitProduct(product)) return false;
  return true;
}
