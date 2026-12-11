/**
 * ops/scripts/strip-product-schema-boilerplate.mjs — pure helpers only (no DB).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  hasBoilerplate,
  stripBoilerplate,
  stripSet,
} from "../ops/scripts/strip-product-schema-boilerplate.mjs";

const AEO =
  '<p data-cc-aeo="1">The Suzuki Swift 2022-2026 Carbon Fiber Steering Trim is sold by CrazzyCars.pk, a Gujranwala car accessories shop founded in 2023; its current price in Pakistan is on this page. One-piece carbon-fiber-style ABS trim for the lower steering spoke on Suzuki Swift New 2022–2026. Cash on Delivery across Pakistan.</p>\n<p>More details.</p>';

test("removes only the boilerplate sentence; the real description becomes the lead", () => {
  const out = stripBoilerplate(AEO);
  assert.equal(hasBoilerplate(out), false);
  assert.match(out, /^<p data-cc-aeo="1">One-piece carbon-fiber-style ABS trim/);
  assert.match(out, /Cash on Delivery across Pakistan\.<\/p>\n<p>More details\.<\/p>$/);
  assert.doesNotMatch(out, /is sold by CrazzyCars\.pk/);
});

test("product names with dots (1.5L, W16W T15) are handled as one sentence", () => {
  const html =
    '<p data-cc-aeo="1">The Toyota Yaris 1.5L Carbon Gear Knob is sold by CrazzyCars.pk, a Gujranwala car accessories shop founded in 2023; its current price in Pakistan is on this page. Fits 1.3 and 1.5 variants.</p>';
  assert.equal(stripBoilerplate(html), '<p data-cc-aeo="1">Fits 1.3 and 1.5 variants.</p>');
});

test("earlier sentences are never removed with it", () => {
  const text = "The kit fits all trims. Another line. The Kit X is sold by CrazzyCars.pk; its current price in Pakistan is on this page. Tail.";
  assert.equal(stripBoilerplate(text), "The kit fits all trims. Another line. Tail.");
});

test("a paragraph holding only the sentence is dropped", () => {
  const html =
    '<p data-cc-aeo="1">The Foo Bar is sold by CrazzyCars.pk, a Gujranwala car accessories shop founded in 2023; its current price in Pakistan is on this page.</p><p>Body.</p>';
  assert.equal(stripBoilerplate(html), "<p>Body.</p>");
});

test("text without the sentence is returned unchanged", () => {
  const html = "<p>Premium ABS splitter. Rs 9,999 on this page.</p>";
  assert.equal(stripBoilerplate(html), html);
  assert.equal(stripSet({ description: html }), null);
});

test("stripSet only touches fields that contain the sentence", () => {
  const set = stripSet({
    description: AEO,
    shortDescription: "Short and clean.",
    seo: { metaDescription: "The Foo is sold by CrazzyCars.pk; its current price in Pakistan is on this page. Buy now." },
  });
  assert.deepEqual(Object.keys(set).sort(), ["description", "seo.metaDescription"]);
  assert.equal(set["seo.metaDescription"], "Buy now.");
});
