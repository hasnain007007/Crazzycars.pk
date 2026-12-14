/**
 * Product <title> / meta description precedence:
 *   1. what the owner stored on the product (seo.metaTitle / seo.metaDescription),
 *   2. the code keyword-map override (PAGE_SEO_OVERRIDES),
 *   3. the template (name / short description).
 * Admin edits must always show on the live page — except clearly stale titles that
 * drop the car make (Toyota/Honda/…) or still use "| Price in PKR".
 */
import { stripTrailingBrandSuffix, withBrandTitleSuffix } from "@/lib/brand";
import { fitMetaDescription } from "@/lib/seo/metaDescription";
import { productFirstTitle, withVariantLabel } from "@/lib/seo/productTitleFit";

const MAX_TITLE = 60;

/** Old SERP suffix from a prior SEO pass — replace with | CrazzyCars.pk via fitProductTitle. */
const LEGACY_PRICE_SUFFIX_RE = /\s*[|\u2013\u2014–—-]\s*(?:Price\s+in\s+)?PKR\s*$/i;

const LEADING_MAKE_RE =
  /^(Toyota|Honda|Suzuki|Hyundai|KIA|Kia|Changan|Haval|MG|Deepal|Proton|Nissan|Mitsubishi|BMW|Audi|Mercedes(?:-Benz)?)\b/i;

function stripLegacyPriceSuffix(raw) {
  return String(raw || "")
    .replace(LEGACY_PRICE_SUFFIX_RE, "")
    .replace(/[\s|\u2013\u2014–—-]+$/g, "")
    .trim();
}

/** True when product name starts with a make the stored title dropped (e.g. "Corolla …" vs "Toyota Corolla …"). */
export function storedProductTitleDropsMake(stored, name) {
  const n = String(name || "").trim();
  const s = stripLegacyPriceSuffix(stored);
  if (!n || !s) return false;
  const makeMatch = n.match(LEADING_MAKE_RE);
  if (!makeMatch) return false;
  const make = makeMatch[1];
  const makeRx = new RegExp(`\\b${make.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
  return makeRx.test(n) && !makeRx.test(s);
}

/**
 * Brand-suffix a product title. Over-long "Vehicle · … Product" names are rewritten
 * product-first so the cut never drops the product type, and a colour variant from the
 * product name is kept so sibling colour pages don't share one title.
 */
/** Ensure "Price in Pakistan" appears before the brand suffix when it fits (Task 10 / H). */
function withPriceInPakistan(text) {
  const t = String(text || "").trim();
  if (!t) return t;
  if (/price\s+in\s+pakistan/i.test(t)) return t;
  const candidate = `${t} Price in Pakistan`;
  // Leave room for " | CrazzyCars.pk" (~16 chars) inside MAX_TITLE when possible.
  if (candidate.length <= MAX_TITLE - 4) return candidate;
  return t;
}

function fitProductTitle(text, name) {
  const base = withPriceInPakistan(
    withVariantLabel(stripTrailingBrandSuffix(stripLegacyPriceSuffix(text)), name)
  );
  if (base.length > MAX_TITLE) {
    const productFirst = productFirstTitle(base, MAX_TITLE);
    if (productFirst) {
      return withBrandTitleSuffix(withPriceInPakistan(productFirst), { maxLen: MAX_TITLE });
    }
  }
  return withBrandTitleSuffix(base, { maxLen: MAX_TITLE });
}

export function productSeoTitle({ name, metaTitle, override }) {
  // forceTitle: SEO uniqueness fixes that must beat a stale stored metaTitle (C3).
  if (override?.forceTitle && override?.title) {
    return fitProductTitle(String(override.title).trim(), name);
  }
  const stored = String(metaTitle || "").trim();
  if (stored && !storedProductTitleDropsMake(stored, name)) {
    return fitProductTitle(stored, name);
  }
  if (override?.title) return String(override.title).trim();
  return fitProductTitle(String(name || "").trim(), name);
}

export function productSeoDescription({ metaDescription, override, fallbacks = [], transform = (t) => t }) {
  // Precedence decides the text; then it is only fitted to 70–160 characters
  // (short → factual tail appended, long → cut at a word).
  const chosen = [metaDescription, override?.meta, ...fallbacks]
    .map((t) => String(t || "").trim())
    .find(Boolean);
  return fitMetaDescription([transform(chosen || "")], fallbacks[fallbacks.length - 1] || "");
}
