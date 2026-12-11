/**
 * GSC "Not found (404)" audit, 10 Dec 2026 (258 URLs read from Search Console on 11 Dec).
 * Deleted products / posts now land on a live page in one hop; deleted homeware
 * products (pre-rebrand catalogue, categories already 410) return 410.
 *
 * Offline by default. Live check of every target (was 200 on 11 Dec 2026):
 *   LIVE_REDIRECT_CHECK=1 node --experimental-strip-types --import ./tests/alias-loader.mjs \
 *     --test tests/seo-redirects-gsc-404-2026-12.test.mjs
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DELETED_URL_REDIRECTS,
  isRedirectSourcePath,
  resolveDeletedFlatSlug,
  resolveDeletedPath,
} from "../storecraft-store/lib/deletedUrlRedirects.mjs";
import { resolveProductRedirectPath } from "../storecraft-store/lib/productFallbackRedirects.mjs";
import {
  GONE_NON_CAR_PRODUCT_PATHS,
  isGoneNonCarCategoryPath,
} from "../storecraft-store/lib/goneCategoryPaths.mjs";

/** source → destination, as added on 11 Dec 2026. */
export const DEC10_REDIRECTS = {
  "/hyundai-tucson-2020-2024-finned-black-front-splitter": "/hyundai-tucson-2020-2024-carbon-look-batman-front-splitter",
  "/hyundai-tucson-2020-2024-red-centre-front-splitter": "/hyundai-tucson-2020-2024-carbon-look-batman-front-splitter",
  "/hyundai-tucson-2020-2024-red-line-side-skirts-4-piece-set": "/hyundai-tucson-2020-2024-carbon-look-side-skirts",
  "/hyundai-sonata-2020-2024-smooth-black-front-splitter": "/hyundai-sonata-2020-2024-carbon-look-batman-front-splitter",
  "/hyundai-sonata-2020-2024-winged-finned-front-splitter": "/hyundai-sonata-2020-2024-carbon-look-batman-front-splitter",
  "/hyundai-sonata-2020-2024-red-line-side-skirts-4-piece-set": "/hyundai-sonata-2020-2024-carbon-look-side-skirts",
  "/hyundai-sonata-n-line-cut-style-rear-bumper-splitter-pair": "/cars/hyundai-sonata-2020-2024",
  "/hyundai-elantra-2016-2020-white-centre-front-splitter": "/hyundai-elantra-2016-2020-carbon-look-batman-front-splitter",
  "/hyundai-elantra-2016-2020-black-side-skirts-4-piece-set": "/hyundai-elantra-2016-2020-carbon-look-side-skirts",
  "/hyundai-elantra-hybrid-2025-present-black-side-skirts-4-piece-set": "/hyundai-elantra-hybrid-2025-present-carbon-look-side-skirts",
  "/hyundai-elantra-hybrid-2025-present-simple-rear-bumper-lip-pair": "/hyundai-elantra-hybrid-2025-present-carbon-look-batman-rear-splitter-pair",
  "/toyota-fortuner-diamond-tread-side-steps": "/cars/toyota-fortuner-2020-present",
  "/honda-civic-x-2016-2021-carbon-fiber-tweeter-speaker-covers": "/cars/honda-civic-x-2016-2021",
  "/honda-civic-x-2016-2021-carbon-fiber-center-console-climate-panel-trim": "/cars/honda-civic-x-2016-2021",
  "/honda-civic-rebirth-2012-2015-carbon-fiber-steering-trim-kit": "/honda-civic-rebirth-2012-2015-carbon-fiber-steering-trim",
  "/honda-civic-reborn-2007-2011-forged-carbon-gear-knob-cover": "/honda-civic-reborn-2007-2011-carbon-gear-knob-cover",
  "/honda-civic-reborn-2007-2011-forged-carbon-gear-knob-cover-crazzycars-pk": "/honda-civic-reborn-2007-2011-carbon-gear-knob-cover",
  "/blogs/match-year-variant-order-car-accessories-online-pakistan": "/blogs/car-accessories-returns-wrong-item-pakistan",
  "/blogs/news/follow-crazzycars-pk-on-tiktok-instagram-and-facebook": "/contact",
};

test("every Dec 10 source resolves to its target (flat slugs and paths)", () => {
  for (const [from, to] of Object.entries(DEC10_REDIRECTS)) {
    assert.equal(resolveDeletedPath(from), to, from);
    if (!from.slice(1).includes("/")) {
      assert.equal(resolveDeletedFlatSlug(from.slice(1)), to, `flat ${from}`);
    }
    assert.ok(
      DELETED_URL_REDIRECTS.some((r) => r.source === from && r.destination === to && r.permanent === true),
      `next.config redirect for ${from}`
    );
  }
});

test("one hop: no target is itself a redirect source or a 410 path", () => {
  for (const to of new Set(Object.values(DEC10_REDIRECTS))) {
    assert.equal(isRedirectSourcePath(to), false, `${to} is a redirect source (chain)`);
    assert.equal(isGoneNonCarCategoryPath(to), false, `${to} is 410`);
  }
});

test("old Shopify /products/<x>-crazzycars-pk handle for the forged gear knob no longer lands on a 404", () => {
  // Single hop: the handle resolves straight to the live product.
  assert.equal(
    resolveProductRedirectPath("honda-civic-reborn-2007-2011-forged-carbon-gear-knob-cover-crazzycars-pk"),
    "/honda-civic-reborn-2007-2011-carbon-gear-knob-cover"
  );
});

test("deleted homeware products return 410, car pages are untouched", () => {
  assert.equal(GONE_NON_CAR_PRODUCT_PATHS.length, 16);
  for (const p of GONE_NON_CAR_PRODUCT_PATHS) {
    assert.equal(isGoneNonCarCategoryPath(p), true, p);
    assert.equal(isRedirectSourcePath(p), false, `${p} both 410 and redirect`);
  }
  assert.equal(isGoneNonCarCategoryPath("/hyundai-tucson-2020-2024-carbon-look-side-skirts"), false);
  assert.equal(isGoneNonCarCategoryPath("/categories/floor-mats"), false);
});

test(
  "every target returns 200 on crazzycars.pk (live)",
  { skip: process.env.LIVE_REDIRECT_CHECK !== "1" && "set LIVE_REDIRECT_CHECK=1 to hit the live site" },
  async () => {
    for (const to of new Set(Object.values(DEC10_REDIRECTS))) {
      const res = await fetch(`https://crazzycars.pk${to}`, {
        redirect: "manual",
        headers: { "User-Agent": "Mozilla/5.0 (crazzycars redirect test)" },
      });
      assert.equal(res.status, 200, to);
    }
  }
);
