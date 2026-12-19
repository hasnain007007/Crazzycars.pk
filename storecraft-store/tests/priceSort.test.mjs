import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { describe, it } from "node:test";

// The helper uses the app's "@/..." imports; point them at this folder.
const root = new URL("../", import.meta.url);
registerHooks({
  resolve(specifier, context, next) {
    if (!specifier.startsWith("@/")) return next(specifier, context);
    return next(new URL(`${specifier.slice(2)}.js`, root).href, context);
  },
});
const { findPriceSortedPage, findSortedPage, priceSortDirection, sortByShownPrice } = await import("../lib/priceSort.js");

const product = (_id, regularPrice, salePrice, extra = {}) => ({
  _id,
  name: `Part ${_id}`,
  pricing: { regularPrice, salePrice, ...extra.pricing },
  categories: extra.categories || [],
});

const rows = [
  product("a", 5000),
  product("b", 9000, 2000),
  product("c", 3000),
  product("d", 8000, 1000, {
    pricing: { saleSchedule: { enabled: true, startDate: "2020-01-01", endDate: "2020-02-01" } },
  }),
  product("e", 20000, 500, { categories: [{ slug: "body-kits" }] }),
  product("f", 3000),
];
const ids = (list) => list.map((p) => p._id).join("");

/** Minimal stand-in for a Mongoose model. */
function fakeModel(all) {
  return {
    find(where) {
      let out = where._id ? all.filter((p) => where._id.$in.includes(p._id)) : [...all];
      const query = {
        select: () => query,
        populate: () => query,
        maxTimeMS: () => query,
        sort: () => query,
        skip: (n) => ((out = out.slice(n)), query),
        limit: (n) => ((out = out.slice(0, n)), query),
        lean: async () => out,
      };
      return query;
    },
  };
}

describe("price sorting uses the price the shopper sees", () => {
  it("uses running sales, ignores finished sales and body kit sale prices", () => {
    assert.equal(ids(sortByShownPrice(rows, 1)), "bcfade");
    assert.equal(ids(sortByShownPrice(rows, -1)), "edacfb");
  });

  it("keeps one order across pages", async () => {
    const opts = { sortSpec: { "pricing.regularPrice": 1 }, limit: 2 };
    const pages = [];
    for (const skip of [0, 2, 4, 6]) {
      pages.push(ids(await findSortedPage(fakeModel(rows), {}, { ...opts, skip })));
    }
    assert.deepEqual(pages, ["bc", "fa", "de", ""]);
  });

  it("hides products before splitting pages, so nothing repeats", async () => {
    const opts = {
      sortSpec: { "pricing.regularPrice": 1 },
      limit: 2,
      keep: (p) => p._id !== "c",
    };
    const one = await findPriceSortedPage(fakeModel(rows), {}, { ...opts, skip: 0 });
    const two = await findPriceSortedPage(fakeModel(rows), {}, { ...opts, skip: 2 });
    assert.deepEqual([ids(one.rows), ids(two.rows), one.total], ["bf", "ad", 5]);
  });

  it("leaves other sorts to the database", async () => {
    assert.equal(priceSortDirection({ createdAt: -1 }), 0);
    const page = await findSortedPage(fakeModel(rows), {}, { sortSpec: { createdAt: -1 }, limit: 2 });
    assert.equal(ids(page), "ab");
  });
});
