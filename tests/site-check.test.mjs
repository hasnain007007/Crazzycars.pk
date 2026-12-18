import { test } from "node:test";
import assert from "node:assert/strict";

await import("./admin-alias-loader.mjs");
const { analysePageHtml, analyseProducts, sitemapLocs, absoluteMediaUrl } = await import(
  "../storecraft-admin/lib/siteCheck.js"
);

test("page analysis flags placeholders, broken values and noindex sitemap pages", () => {
  const good = '<title>Floor mats</title><meta name="robots" content="index, follow"><meta name="description" content="Mats"><link rel="canonical" href="https://crazzycars.pk/floor-mats"><h1>Floor mats</h1><p>Rs 1,999</p>';
  assert.deepEqual(analysePageHtml(good, { inSitemap: true }), []);
  const bad =
    '<title>x</title><meta name="robots" content="noindex"><h1>a</h1><h1>b</h1><p>Hi {customerName}, total Rs NaN</p><script>var a={x}</script>';
  const checks = analysePageHtml(bad, { inSitemap: true }).map((i) => i.check);
  assert.ok(checks.includes("Hidden from Google"));
  assert.ok(checks.includes("Unfilled placeholder"));
  assert.ok(checks.includes("Broken value"));
  assert.ok(checks.includes("Heading"));
  // Script contents are not shopper-visible text.
  assert.deepEqual(analysePageHtml('<title>t</title><script>if(a){b}</script>'), []);
});

test("product analysis", () => {
  const issues = analyseProducts([
    { _id: "1", articleNo: "A", status: "active", media: { images: [] }, pricing: { salePrice: 999 }, categories: ["c"] },
    { _id: "2", articleNo: "B", status: "active", media: { images: [{ url: "/x.webp" }] }, pricing: { salePrice: 0 }, categories: ["c"] },
    { _id: "3", articleNo: "C", status: "active", media: { images: [{ url: "/x.webp" }] }, pricing: { salePrice: 5000, regularPrice: 4000 }, categories: [] },
    { _id: "4", articleNo: "D", status: "draft", media: { images: [] }, pricing: { salePrice: 100 } },
    { _id: "5", articleNo: "E", status: "active", media: { images: [{ url: "/y" }] }, pricing: { salePrice: 100 }, categories: ["c"] },
    // No sale running (null / 0) → the regular price is the price, not "Rs 0".
    { _id: "6", articleNo: "F", status: "active", media: { images: [{ url: "/y" }] }, pricing: { salePrice: null, regularPrice: 6499 }, categories: ["c"] },
    { _id: "7", articleNo: "G", status: "active", media: { images: [{ url: "/y" }] }, pricing: { salePrice: 0, regularPrice: 6499 }, categories: ["c"] },
  ]);
  const by = (sku) => issues.filter((i) => i.sku === sku).map((i) => i.check);
  assert.deepEqual(by("A"), ["Live product without photo"]);
  assert.deepEqual(by("B"), ["No price"]);
  assert.deepEqual(by("C"), ["Sale price above regular price", "No category"]);
  assert.deepEqual(by("D"), ["Draft (not on sale)"]);
  assert.deepEqual(by("E"), []);
  assert.deepEqual(by("F"), []);
  assert.deepEqual(by("G"), []);
});

test("sitemap and media URL helpers", () => {
  assert.deepEqual(sitemapLocs("<url><loc> https://x.pk/a </loc></url><loc>https://x.pk/b</loc>"), [
    "https://x.pk/a",
    "https://x.pk/b",
  ]);
  assert.equal(absoluteMediaUrl("/media/p.webp", "https://x.pk"), "https://x.pk/media/p.webp");
  assert.equal(absoluteMediaUrl("https://cdn/p.webp", "https://x.pk"), "https://cdn/p.webp");
});

test("website check flags SEO problems on sitemap pages", async () => {
  const { analysePageHtml } = await import("../storecraft-admin/lib/siteCheck.js");
  const good = `<title>Short title</title><meta name="description" content="x"/><link rel="canonical" href="https://crazzycars.pk/shop"/><h1>Shop</h1>`;
  assert.deepEqual(analysePageHtml(good, { inSitemap: true, url: "https://crazzycars.pk/shop/" }), []);
  const bad = `<title>${"x".repeat(70)}</title><link rel="canonical" href="https://crazzycars.pk/other"/><h1>a</h1><script type="application/ld+json">{bad</script>`;
  const checks = analysePageHtml(bad, { inSitemap: true, url: "https://crazzycars.pk/shop" }).map((i) => i.check);
  assert.ok(checks.includes("Long title"));
  assert.ok(checks.includes("No description"));
  assert.ok(checks.includes("Canonical points elsewhere"));
  assert.ok(checks.includes("Broken structured data"));
});
