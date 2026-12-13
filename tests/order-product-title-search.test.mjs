/**
 * Product-title search must find every order for a SKU across statuses
 * (delivered + pending + returned), even when line-item names truncate
 * or use different dashes.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildOrderSearchOr,
  buildProductTitleItemClauses,
  flexibleProductNameRegex,
  looksLikeProductTitleSearch,
  productTitleTokens,
} from "../storecraft-admin/lib/orderSearch.js";

const TITLE =
  "Toyota Corolla 2012 Top AC Panel Center Dashboard AC Vent Button 2008–2013";
const TITLE_HYPHEN =
  "Toyota Corolla 2012 Top AC Panel Center Dashboard AC Vent Button 2008-2013";
const TITLE_TRUNC =
  "Toyota Corolla 2012 Top AC Panel Center Dashboard AC Vent Butto 2008-2013";

describe("product title order search", () => {
  it("detects a pasted product title", () => {
    assert.equal(looksLikeProductTitleSearch(TITLE), true);
    assert.equal(looksLikeProductTitleSearch("ORD-2026-00562"), false);
    assert.equal(looksLikeProductTitleSearch("03001234567"), false);
  });

  it("token AND matches truncated and hyphen variants", () => {
    const clauses = buildProductTitleItemClauses(TITLE);
    assert.equal(clauses.length, 1);
    const and = clauses[0].$and;
    assert.ok(and.length >= 4);

    function matchesName(name) {
      return and.every((c) => c["items.name"].test(name));
    }

    assert.equal(matchesName(TITLE), true);
    assert.equal(matchesName(TITLE_HYPHEN), true);
    // First 8 tokens skip the fragile "Button" suffix, so truncated "Butto" still matches.
    assert.equal(matchesName(TITLE_TRUNC), true);
  });

  it("flexible dash regex bridges en-dash and hyphen full titles", () => {
    const rx = flexibleProductNameRegex(TITLE);
    assert.ok(rx);
    assert.equal(rx.test(TITLE_HYPHEN), true);
    assert.equal(rx.test(TITLE), true);
  });

  it("buildOrderSearchOr includes token AND and flexible name clauses", () => {
    const or = buildOrderSearchOr(TITLE);
    assert.ok(Array.isArray(or));
    assert.ok(or.some((c) => c.$and));
    assert.ok(or.some((c) => c["items.name"] instanceof RegExp && String(c["items.name"]).includes("\\-")));
  });

  it("keeps meaningful tokens from the title", () => {
    const tokens = productTitleTokens(TITLE);
    assert.ok(tokens.includes("Toyota") || tokens.includes("Corolla"));
    assert.ok(tokens.includes("Dashboard") || tokens.includes("Panel"));
    assert.ok(tokens.length >= 4);
  });
});
