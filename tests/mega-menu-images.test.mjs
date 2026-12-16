import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../storecraft-store/components/store/MegaMenu.jsx", import.meta.url), "utf8");

test("the category menu loads the small copies of category pictures, not the 2 MB originals", () => {
  assert.match(src, /src=\{sizedCatImage\(img, 400\)\}/);
  assert.match(src, /src=\{sizedCatImage\(focusImage, 800\)\}/);
  // and falls back to the original when a small copy is missing
  assert.equal((src.match(/onError=\{\(e\) => showOriginalOnError\(e, /g) || []).length, 2);
  const fn = new Function(`${src.match(/function sizedCatImage[\s\S]*?\n}\n/)[0]}; return sizedCatImage;`)();
  assert.equal(fn("/media/categories/utility-illust-be7eaaaf2c.png", 400), "/media/categories/utility-illust-be7eaaaf2c-400.webp");
  assert.equal(fn("/media/categories/exterior-bd112eab67.webp", 800), "/media/categories/exterior-bd112eab67-800.webp");
  assert.equal(fn("/media/categories/exterior-bd112eab67-400.webp", 800), "/media/categories/exterior-bd112eab67-400.webp");
  assert.equal(fn("/media/products/x-400.webp", 400), "/media/products/x-400.webp");
  assert.equal(fn("https://cdn.example.com/a.png", 400), "https://cdn.example.com/a.png");
});
