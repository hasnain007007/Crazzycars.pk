/**
 * SEO audit 10 Dec 2026: 255 <img> tags without width/height. They came from five
 * call sites (homepage band, /cars grid, car page hero, blog post, /categories grid).
 * Each must now carry width + height (CSS still sizes the box; attrs give the ratio).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";

const read = (rel) => readFileSync(new URL(`../storecraft-store/${rel}`, import.meta.url), "utf8");

/** Every <img …> opening tag in a JSX source, attributes only. */
function imgTags(src) {
  return [...src.matchAll(/<img\b([\s\S]*?)\/?>(?=\s*[\n)}:<])/g)].map((m) => m[1]);
}

const CASES = [
  ["components/home/WhyChooseUs.jsx", /alt="CrazzyCars\.pk — car accessories from Gujranwala"/, 800, 240],
  ["app/cars/page.jsx", /alt=\{v\.displayName\}/, 400, 400],
  ["app/cars/[slug]/page.jsx", /accessories in Pakistan`\}/, 1000, 1000],
  ["components/store/BlogPostView.jsx", /post\.featuredImage\.altText/, 900, 480],
  ["components/store/BlogPostView.jsx", /alt=\{p\.name \|\| "Product"\}/, 400, 400],
  ["components/store/BlogPostView.jsx", /alt=\{p\.title\}/, 400, 400],
  ["components/store/CategoriesPageClient.jsx", /categoryImageUrl\(cat\.image\.url, 400\)/, 400, 400],
];

for (const [file, marker, w, h] of CASES) {
  test(`${file} ${marker.source.slice(0, 40)} has width=${w} height=${h}`, () => {
    const tag = imgTags(read(file)).find((t) => marker.test(t));
    assert.ok(tag, "img not found");
    assert.match(tag, new RegExp(`width=\\{${w}\\}`));
    assert.match(tag, new RegExp(`height=\\{${h}\\}`));
  });
}
