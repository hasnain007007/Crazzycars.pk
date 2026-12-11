// Run: node --import ./tests/alias-loader.mjs --test tests/seo-audit-2026-12-10.test.mjs
import assert from "node:assert/strict";
import { describe, test, beforeEach } from "node:test";
import { _clearLiveCarLinkCache, filterLiveCarLinks } from "../storecraft-store/lib/seo/liveCarLinks.js";

describe("filterLiveCarLinks drops /cars/* hubs that 404", () => {
  beforeEach(() => _clearLiveCarLinkCache());

  const vehicles = {
    "honda-civic-x-2016-2021": { slug: "honda-civic-x-2016-2021" },
    "toyota-yaris-sedan-2020-2024": { slug: "toyota-yaris-sedan-2020-2024" },
  };
  const productsFor = { "honda-civic-x-2016-2021": [{ slug: "a" }], "toyota-yaris-sedan-2020-2024": [] };
  const deps = {
    load: async (slug) => vehicles[slug] || null,
    products: async (v) => productsFor[v.slug] || [],
  };

  test("keeps hubs with products, drops empty and unknown hubs", async () => {
    const out = await filterLiveCarLinks(
      [
        { slug: "honda-civic-x-2016-2021", href: "/cars/honda-civic-x-2016-2021", label: "Civic X" },
        { slug: "toyota-yaris-sedan-2020-2024", href: "/cars/toyota-yaris-sedan-2020-2024", label: "Yaris" },
        { slug: "honda-city-gd-2003-2006", href: "/cars/honda-city-gd-2003-2006", label: "City GD" },
      ],
      deps
    );
    assert.deepEqual(out.map((l) => l.slug), ["honda-civic-x-2016-2021"]);
  });

  test("uses the vehicle's canonical slug in the href", async () => {
    const out = await filterLiveCarLinks([{ slug: "civic-x" }], {
      load: async () => ({ slug: "honda-civic-x-2016-2021" }),
      products: async () => [{}],
    });
    assert.equal(out[0].href, "/cars/honda-civic-x-2016-2021");
  });

  test("caches per slug, so a page with repeat links does one lookup", async () => {
    let calls = 0;
    const counting = { ...deps, load: async (s) => (calls++, vehicles[s] || null) };
    await filterLiveCarLinks([{ slug: "honda-civic-x-2016-2021" }, { slug: "honda-civic-x-2016-2021" }], counting);
    await filterLiveCarLinks([{ slug: "honda-civic-x-2016-2021" }], counting);
    assert.equal(calls, 1);
  });

  test("a failed lookup keeps the link instead of hiding it", async () => {
    const out = await filterLiveCarLinks([{ slug: "x", href: "/cars/x" }], {
      load: async () => {
        throw new Error("db down");
      },
    });
    assert.equal(out.length, 1);
  });
});
