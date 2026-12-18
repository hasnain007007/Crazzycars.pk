import test from "node:test";
import assert from "node:assert/strict";
import { robotsForProduct, shouldDelistFromDiscovery, allowInternalSeoLink } from "../storecraft-store/lib/seo/carTierPolicy.js";
import { PRODUCT_NOINDEX, PRODUCT_SITEMAP_FORCE } from "../storecraft-store/config/productIndexOverrides.js";
import { resolveDeletedPath } from "../storecraft-store/lib/deletedUrlRedirects.mjs";
import { productBrandName } from "../storecraft-store/lib/seo/jsonld.js";

test("diamond-tread side steps with no orders are noindex,follow and out of link lists", () => {
  for (const slug of PRODUCT_NOINDEX) {
    assert.deepEqual(robotsForProduct(slug), { index: false, follow: true });
    assert.equal(shouldDelistFromDiscovery(slug), true);
    assert.equal(allowInternalSeoLink(slug), false);
  }
  assert.equal(PRODUCT_NOINDEX.includes("diamond-tread-suv-side-steps"), false);
});

test("nothing redirects to a noindex product", () => {
  for (const slug of PRODUCT_NOINDEX) {
    // The redirect map must never point at these pages.
    assert.equal(resolveDeletedPath(`/${slug}`), null);
  }
});

test("Civic ES pages are forced into the sitemap", () => {
  assert.deepEqual([...PRODUCT_SITEMAP_FORCE].sort(), ["civic-es-arched-spoiler", "civic-es-low-spoiler-brake-lens", "civic-es-smooth-body-kit"]);
});

test("Tucson Hybrid URLs no longer redirect to the older Tucson page", () => {
  assert.equal(resolveDeletedPath("/cars/tucson-hybrid-2025-nx4"), null);
  assert.equal(resolveDeletedPath("/cars/hyundai-tucson-hybrid-2024-tucson-hybrid-2025-nx4"), null);
});

test("match-year post goes to the car picker", () => {
  assert.equal(resolveDeletedPath("/blogs/match-year-variant-order-car-accessories-online-pakistan"), "/cars");
});

test("brand is CrazzyCars.pk unless a genuine brand is set (vendor ignored)", () => {
  assert.equal(productBrandName({ vendor: "OEM Style" }), "CrazzyCars.pk");
  assert.equal(productBrandName({ genuineBrand: "Osram" }), "Osram");
});
