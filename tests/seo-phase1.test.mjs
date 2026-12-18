/**
 * SEO plan Phase 1 (19 Dec 2026): admin redirects, empty-category target,
 * page-2+ metadata, AI catalog variant labels, retargeted deleted URLs.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildAdminRedirectMap, normaliseRedirectPath } from "../storecraft-store/lib/adminRedirects.mjs";
import { emptyCategoryRedirectTarget } from "../storecraft-store/lib/emptyLeafCategory.js";
import { applyListingPageToMetadata, listingRobots, listingPageSuffix, parseListingSearchParams } from "../storecraft-store/lib/listingQuery.js";
import { variantOptionsLabel } from "../storecraft-store/lib/aiCatalog.js";
import { resolveDeletedPath } from "../storecraft-store/lib/deletedUrlRedirects.mjs";
import { resolveVehicleSlugRedirect } from "../storecraft-store/lib/vehicleSlugRedirects.mjs";

test("admin redirect map: normalises paths and drops unsafe rows", () => {
  assert.equal(normaliseRedirectPath("/Old-Page/"), "/old-page");
  assert.equal(normaliseRedirectPath("https://crazzycars.pk/X?y=1"), "/x");
  const map = buildAdminRedirectMap([
    { fromPath: "/Old-Page/", toPath: "/new-page", type: 301 },
    { fromPath: "/temp", toPath: "https://crazzycars.pk/sale?x=1", type: 302 },
    { fromPath: "/self", toPath: "/self/" },
    { fromPath: "/evil", toPath: "https://example.com/" },
    { fromPath: "/proto", toPath: "//example.com" },
    { fromPath: "/priv", toPath: "/admin/settings" },
    { fromPath: "/", toPath: "/shop" },
    { fromPath: "", toPath: "/shop" },
  ]);
  assert.deepEqual(map.get("/old-page"), { to: "/new-page", status: 301 });
  assert.deepEqual(map.get("/temp"), { to: "/sale?x=1", status: 302 });
  for (const k of ["/self", "/evil", "/proto", "/priv", "/"]) assert.equal(map.has(k), false, k);
});

test("empty category goes to its parent shelf, else /categories", () => {
  assert.equal(
    emptyCategoryRedirectTarget({
      category: { slug: "dash-cameras" },
      breadcrumbs: [{ slug: "" }, { slug: "gadgets" }, { slug: "dash-cameras" }],
    }),
    "/categories/gadgets"
  );
  assert.equal(emptyCategoryRedirectTarget({ category: { slug: "x" }, breadcrumbs: [{ slug: "x" }] }), "/categories");
  // Parent merged into another category → go straight to the final one (one hop).
  assert.equal(
    emptyCategoryRedirectTarget({
      category: { slug: "dashboard-perfumes" },
      breadcrumbs: [{ slug: "fragrances" }, { slug: "dashboard-perfumes" }],
    }),
    resolveDeletedPath("/categories/fragrances")
  );
  assert.notEqual(resolveDeletedPath("/categories/fragrances"), null);
  assert.equal(emptyCategoryRedirectTarget(null), "/categories");
});

test("page 2+ is indexable and titled '– Page N'; facets stay noindex", () => {
  assert.equal(listingRobots(parseListingSearchParams({ page: "3" })).index, true);
  assert.equal(listingRobots(parseListingSearchParams({ page: "3", sort: "price-asc" })).index, false);
  assert.equal(listingRobots(parseListingSearchParams({}), { thin: true }).index, false);
  assert.equal(listingPageSuffix(1), "");
  const m = applyListingPageToMetadata(
    { title: { absolute: "Side Skirts Price in Pakistan | CrazzyCars.pk" }, description: "Shop side skirts.", openGraph: { title: "Side Skirts | CrazzyCars.pk" } },
    2
  );
  assert.equal(m.title.absolute, "Side Skirts Price in Pakistan – Page 2 | CrazzyCars.pk");
  assert.equal(m.description, "Shop side skirts. Page 2.");
  assert.equal(m.openGraph.title, "Side Skirts – Page 2 | CrazzyCars.pk");
  const same = { title: "A" };
  assert.equal(applyListingPageToMetadata(same, 1), same);
});

test("AI catalog variant labels never print [object Object]", () => {
  assert.equal(variantOptionsLabel([{ name: "Colour", value: "Red" }, { name: "Size", value: "L" }]), "Red / L");
  assert.equal(variantOptionsLabel({ Colour: "Red" }), "Red");
  assert.equal(variantOptionsLabel(null), "");
  assert.doesNotMatch(variantOptionsLabel([{ name: "Fit" }, {}]), /object/);
});

test("deleted per-car URLs go to the car hub, never a noindex per-car clone", () => {
  assert.equal(resolveDeletedPath("/hyundai-tucson-2020-2024-red-centre-front-splitter"), "/cars/hyundai-tucson-2020-2024");
  assert.equal(resolveDeletedPath("/hyundai-sonata-2020-2024-smooth-black-front-splitter"), "/cars/hyundai-sonata-2020-2024");
  assert.equal(resolveDeletedPath("/hyundai-elantra-2016-2020-white-centre-front-splitter"), "/categories/splitters-side-skirts");
  assert.equal(resolveDeletedPath("/pages/return-refund-policy-1"), "/returns-policy");
  assert.equal(resolveDeletedPath("/categories/mud-flaps"), "/categories/exterior");
  assert.equal(resolveVehicleSlugRedirect("/cars/toyota-corolla-axio-2014-2022"), "/cars/toyota-axio-2014-2022");
});
