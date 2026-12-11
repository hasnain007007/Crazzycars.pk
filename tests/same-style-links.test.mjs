/**
 * "Same style for other cars" links on product pages (SEO audit 10 Dec 2026: orphan
 * splitters / side skirts). Pure helpers + wiring checks; no DB.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  SAME_STYLE_LIMIT,
  pickSameStyle,
  sameStyleSlugFilter,
  styleKeyFromSlug,
} from "../storecraft-store/lib/styleFamily.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = (rel) => readFileSync(path.join(root, rel), "utf8");

test("style key is the slug ending after the car's year range", () => {
  assert.equal(styleKeyFromSlug("hyundai-tucson-2020-2024-carbon-look-batman-front-splitter"), "carbon-look-batman-front-splitter");
  assert.equal(styleKeyFromSlug("hyundai-tucson-hybrid-2025-present-carbon-look-batman-front-splitter"), "carbon-look-batman-front-splitter");
  assert.equal(styleKeyFromSlug("toyota-fortuner-2020-2026-tpe-floor-mats-premium"), "tpe-floor-mats-premium");
});

test("no key for slugs without a car year, short or generic styles", () => {
  assert.equal(styleKeyFromSlug("hyundai-tucson-premium-metal-key-cover"), null);
  assert.equal(styleKeyFromSlug("honda-civic-x-2016-2021-body-kit-d1"), null);
  assert.equal(styleKeyFromSlug("toyota-corolla-2014-2026-floor-mats"), null);
  assert.equal(styleKeyFromSlug("honda-civic-x-2016-2021-rear-canard"), null);
  assert.equal(styleKeyFromSlug(""), null);
  assert.equal(sameStyleSlugFilter("hyundai-tucson-premium-metal-key-cover"), null);
});

test("Mongo filter matches the style ending, regex-escaped", () => {
  assert.deepEqual(sameStyleSlugFilter("hyundai-sonata-2020-2024-carbon-look-side-skirts"), {
    $regex: "-carbon-look-side-skirts$",
  });
});

test("siblings: same style only, never self, capped at 8", () => {
  const self = "hyundai-tucson-2020-2024-carbon-look-batman-front-splitter";
  const rows = [
    { slug: self },
    { slug: "hyundai-sonata-2020-2024-carbon-look-batman-front-splitter" },
    { slug: "hyundai-sonata-dn8-facelift-carbon-look-batman-front-splitter" },
    { slug: "hyundai-elantra-2016-2020-red-carbon-look-batman-front-splitter" },
    ...Array.from({ length: 12 }, (_, i) => ({ slug: `car${i}-model-2020-2024-carbon-look-batman-front-splitter` })),
  ];
  const out = pickSameStyle(self, rows).map((r) => r.slug);
  assert.equal(out.length, SAME_STYLE_LIMIT);
  assert.ok(!out.includes(self));
  assert.equal(out[0], "hyundai-sonata-2020-2024-carbon-look-batman-front-splitter");
  assert.equal(out[1], "hyundai-sonata-dn8-facelift-carbon-look-batman-front-splitter");
  assert.ok(!out.includes("hyundai-elantra-2016-2020-red-carbon-look-batman-front-splitter"));
});

test("product page loads the list server-side and renders it first", () => {
  const page = src("storecraft-store/app/[slug]/page.jsx");
  assert.match(page, /sameStyleSlugFilter\(product\.slug\)/);
  assert.match(page, /out\.sameStyleProducts = pickSameStyle\(product\.slug, rows\)/);
  const comp = src("storecraft-store/components/store/ProductRelatedLinks.jsx");
  assert.doesNotMatch(comp, /^["']use client["']/m);
  assert.match(comp, /<LinkList title="Same style for other cars" items=\{sameStyleProducts\} \/>/);
});
