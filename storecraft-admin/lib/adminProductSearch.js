/**
 * Admin product list / invoice catalog search.
 * Tolerates pasted titles with en-dash vs hyphen, extra spaces, and multi-word AND tokens.
 */
import {
  escapeRegex,
  flexibleProductNameRegex,
  productTitleTokens,
} from "@/lib/orderSearch";

const SEARCH_FIELDS = [
  "name",
  "slug",
  "articleNo",
  "inventory.sku",
  "shortDescription",
  "tags",
  "compatibleCars.make",
  "compatibleCars.model",
  "vehicleCompatibility.vehicles.make",
  "vehicleCompatibility.vehicles.model",
];

/**
 * Build a Mongo filter fragment for product text search (merge into status/category filter).
 * Returns null when search is empty.
 * @param {string} search
 * @returns {object|null}
 */
export function buildAdminProductSearchFilter(search) {
  const raw = String(search || "").trim();
  if (!raw) return null;

  const rx = new RegExp(escapeRegex(raw), "i");
  const flexNameRx = flexibleProductNameRegex(raw);
  const tokens = productTitleTokens(raw);

  const or = SEARCH_FIELDS.map((field) => ({ [field]: rx }));

  if (flexNameRx) {
    or.push({ name: flexNameRx }, { slug: flexNameRx }, { shortDescription: flexNameRx });
  }

  // Multi-word paste: every significant token must appear in the name (dash-safe via tokenization).
  if (tokens.length >= 2) {
    const use = tokens.slice(0, 8);
    or.push({
      $and: use.map((t) => ({ name: new RegExp(escapeRegex(t), "i") })),
    });
    or.push({
      $and: use.map((t) => ({ slug: new RegExp(escapeRegex(t), "i") })),
    });
  }

  return { $or: or };
}
