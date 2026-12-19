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
export async function findSortedPage(Product, filter, { sortSpec, skip = 0, limit, select, populate }) {
  const load = (where) => {
    let query = Product.find(where);
    if (select) query = query.select(select);
    if (populate) query = query.populate(populate, "name slug");
    return query;
  };

  const dir = priceSortDirection(sortSpec);
  if (!dir) return load(filter).sort(sortSpec).skip(skip).limit(limit).lean();

  const light = await Product.find(filter)
    .select(PRICE_FIELDS)
    .populate("categories", "name slug")
    .maxTimeMS(8000)
    .lean();
  const ids = sortByShownPrice(light, dir)
    .slice(skip, skip + limit)
    .map((p) => p._id);
  if (!ids.length) return [];
  const byId = new Map((await load({ _id: { $in: ids } }).lean()).map((p) => [String(p._id), p]));
  return ids.map((id) => byId.get(String(id))).filter(Boolean);
}
