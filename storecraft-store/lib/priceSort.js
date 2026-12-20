/**
 * Price sorting by what the shopper pays (sale price when the sale is on), not the crossed-out
 * price. Mongo cannot sort on that rule (schedules, body kits), so the matching products are
 * ordered here from a few light fields and only the requested page is loaded in full.
 */
import { effectiveUnitPrice } from "@/lib/storePricing";

const PRICE_KEY = "pricing.regularPrice";
/** Fields effectiveUnitPrice reads, including the body kit check. */
const PRICE_FIELDS =
  "name slug tags categories pricing.regularPrice pricing.salePrice pricing.saleSchedule";

/** 1 = low to high, -1 = high to low, 0 = not a price sort. */
export function priceSortDirection(sortSpec) {
  const dir = sortSpec?.[PRICE_KEY];
  if (!dir) return 0;
  return dir === -1 || dir === "desc" ? -1 : 1;
}

export function sortByShownPrice(products, dir) {
  return products
    .map((p) => ({ p, price: effectiveUnitPrice(p), id: String(p._id) }))
    .sort((a, b) => (a.price - b.price) * dir || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((x) => x.p);
}

/**
 * One page of products for a listing, in the shopper's chosen order.
 * @param {import("mongoose").Model} Product
 * @param {object} filter
 * @param {{ sortSpec: object, skip?: number, limit: number, select?: string, populate?: string }} opts
 */
export async function findSortedPage(Product, filter, opts) {
  const { sortSpec, skip = 0, limit } = opts;
  if (priceSortDirection(sortSpec)) return (await findPriceSortedPage(Product, filter, opts)).rows;
  return loadFull(Product, filter, opts).sort(sortSpec).skip(skip).limit(limit).lean();
}

/**
 * Price-sorted page plus the number of products in the list.
 * `keep` hides products before the list is split, so pages never overlap;
 * `keepFields` names the extra fields it reads.
 */
export async function findPriceSortedPage(
  Product,
  filter,
  { sortSpec, skip = 0, limit, select, populate, keep, keepFields = "" }
) {
  const light = await Product.find(filter)
    .select(`${PRICE_FIELDS} ${keepFields}`.trim())
    .populate("categories", "name slug")
    .maxTimeMS(8000)
    .lean();
  const ordered = sortByShownPrice(keep ? light.filter(keep) : light, priceSortDirection(sortSpec));
  const ids = ordered.slice(skip, skip + limit).map((p) => p._id);
  if (!ids.length) return { rows: [], total: ordered.length };
  const found = await loadFull(Product, { _id: { $in: ids } }, { select, populate }).lean();
  const byId = new Map(found.map((p) => [String(p._id), p]));
  return { rows: ids.map((id) => byId.get(String(id))).filter(Boolean), total: ordered.length };
}

/** "1500" → 1500; empty, negative or not a number → null (no limit). */
export function priceLimit(raw) {
  if (raw == null || String(raw).trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function inShownPriceRange(product, min, max) {
  const price = effectiveUnitPrice(product);
  return (min == null || price >= min) && (max == null || price <= max);
}

/**
 * Price filter by what the shopper pays (sale dates and the body kit rule included),
 * as a Mongo condition to add to a list's filter. Null when no limit was asked for.
 */
export async function shownPriceRangeFilter(Product, baseFilter, { min = null, max = null } = {}) {
  if (min == null && max == null) return null;
  const light = await Product.find(baseFilter)
    .select(PRICE_FIELDS)
    .populate("categories", "name slug")
    .maxTimeMS(8000)
    .lean();
  return { _id: { $in: light.filter((p) => inShownPriceRange(p, min, max)).map((p) => p._id) } };
}

function loadFull(Product, where, { select, populate }) {
  let query = Product.find(where);
  if (select) query = query.select(select);
  if (populate) query = query.populate(populate, "name slug");
  return query;
}
