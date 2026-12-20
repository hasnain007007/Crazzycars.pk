/**
 * Database side of the catalogue search: keeps a small index of the live catalogue in memory and
 * turns a ranked id list back into products. Matching rules live in catalogSearch.js.
 */
import Product from "@/lib/models/Product.model";
import "@/lib/models/Category.model";
import { STOREFRONT_PRODUCT_FILTER } from "@/lib/productVisibility";
import { findSortedPage } from "@/lib/priceSort";
import { buildCatalogIndex, searchCatalogIndex } from "@/lib/catalogSearch";

const INDEX_FIELDS =
  "name slug tags searchSynonyms articleNo categories featured isFeatured createdAt compatibleCars.make compatibleCars.model compatibleCars.yearFrom compatibleCars.yearTo vehicleCompatibility.vehicles";
/** A new or renamed product is searchable within this long. */
const INDEX_TTL_MS = 2 * 60 * 1000;

let cached = null; // { at, index }
let loading = null;

async function loadIndex() {
  const docs = await Product.find(STOREFRONT_PRODUCT_FILTER)
    .select(INDEX_FIELDS)
    .populate("categories", "name")
    .maxTimeMS(8000)
    .lean();
  cached = { at: Date.now(), index: buildCatalogIndex(docs) };
  return cached.index;
}

async function getIndex() {
  if (cached && Date.now() - cached.at < INDEX_TTL_MS) return cached.index;
  if (!loading) {
    loading = loadIndex().finally(() => {
      loading = null;
    });
  }
  // A stale index answers straight away while the new one loads.
  if (cached) {
    loading.catch((e) => console.error("[catalogSearch] index refresh failed:", e?.message || e));
    return cached.index;
  }
  return loading;
}

/**
 * @param {object} baseFilter status, category, price… (no $text)
 * @param {{ limit: number, skip?: number, select?: string, populate?: string, sortSpec?: object | null }} opts
 *   sortSpec: only pass a sort the shopper chose; leave it out for best match first.
 * @returns {Promise<{ rows: object[], total: number, match: string, correctedQuery: string }>}
 */
export async function searchCatalog(baseFilter, q, { limit, skip = 0, select, populate, sortSpec = null }) {
  const [index, allowedDocs] = await Promise.all([
    getIndex(),
    Product.find(baseFilter).select("_id").maxTimeMS(5000).lean(),
  ]);
  const allowed = new Set(allowedDocs.map((d) => String(d._id)));
  const { ids, match, correctedQuery } = searchCatalogIndex(index, q, { allowed });
  const result = { total: ids.length, match, correctedQuery };
  if (!ids.length) return { rows: [], ...result };

  const fetch = (filter) => {
    let query = Product.find(filter);
    if (select) query = query.select(select);
    if (populate) query = query.populate(populate, "name slug");
    return query.maxTimeMS(5000);
  };

  if (sortSpec) {
    const rows = await findSortedPage(Product, { _id: { $in: ids } }, {
      sortSpec: { ...sortSpec, _id: 1 },
      skip,
      limit,
      select,
      populate,
    });
    return { rows, ...result };
  }
  const pageIds = ids.slice(skip, skip + limit);
  const byId = new Map((await fetch({ _id: { $in: pageIds } }).lean()).map((r) => [String(r._id), r]));
  return { rows: pageIds.map((id) => byId.get(id)).filter(Boolean), ...result };
}
