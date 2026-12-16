import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { HERO_PRODUCTS, heroProductSrc, heroProductSrcSet } from "../storecraft-store/lib/heroSlides.js";
import { CRITICAL_CSS } from "../storecraft-store/lib/criticalCss.js";

const store = new URL("../storecraft-store/", import.meta.url);
const pub = (p) => new URL(`public${p}`, store);
const read = (p) => readFileSync(new URL(p, store), "utf8");

// Size of a .webp file, read from its header.
function webpSize(url) {
  const b = readFileSync(url);
  const kind = b.toString("latin1", 12, 16);
  if (kind === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  if (kind === "VP8L") {
    const n = b.readUInt32LE(21);
    return [(n & 0x3fff) + 1, ((n >>> 14) & 0x3fff) + 1];
  }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

test("every banner product has light pictures with the sizes the page is told", () => {
  assert.ok(HERO_PRODUCTS.length >= 3 && HERO_PRODUCTS.length <= 8);
  const ids = new Set();
  for (const p of HERO_PRODUCTS) {
    assert.ok(!ids.has(p.id), `${p.id} twice`);
    ids.add(p.id);
    assert.match(p.slug, /^[a-z0-9-]+$/);
    assert.ok(p.name && p.name.length <= 32, p.id);
    assert.match(p.glow, /^#[0-9a-f]{6}$/i);
    assert.deepEqual(webpSize(pub(heroProductSrc(p, 800))), [p.w, p.h], p.id);
    assert.equal(webpSize(pub(heroProductSrc(p, 480)))[0], p.sw, p.id);
    assert.ok(statSync(pub(heroProductSrc(p, 480))).size < 45_000, `${p.id} is too heavy for phones`);
    assert.match(heroProductSrcSet(p), new RegExp(`${p.sw}w, .*${p.w}w$`));
  }
});

test("products are shown as products, with live prices, never fitted on a car", () => {
  assert.doesNotMatch(read("lib/heroSlides.js"), /Rs\.?\s*\d/);
  assert.match(read("app/page.jsx"), /fetchHeroProducts\(\)/);
  assert.match(read("lib/serverHeroSlides.js"), /WEBSITE_PRODUCT_FILTER/);
  const ui = read("components/home/BrandShowcase.jsx");
  assert.doesNotMatch(ui, /pin|fitted|Fits here/i);
  // class names with "price" in them are forced to black by a site-wide rule
  assert.doesNotMatch(ui, /className="[^"]*price/);
  assert.ok(!existsSync(pub("/hero-parts")));
});

test("the banner keeps the SEO heading and its space is reserved before the full styles arrive", () => {
  assert.match(read("components/home/BrandShowcase.jsx"), /<h1 className="bsx__lockup">[\s\S]*Car Accessories in Pakistan/);
  assert.match(CRITICAL_CSS, /\.bsx\{[^}]*height:clamp\(/);
  assert.match(read("app/page.jsx"), /rel="preload" as="image" imageSrcSet=\{heroProductSrcSet\(HERO_PRODUCTS\[0\]\)\}/);
});
