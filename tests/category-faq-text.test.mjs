/** Category FAQ text pulled from the description must be plain text, not HTML codes. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { faqTextFromHtml } from "../storecraft-store/lib/seo/faqText.js";

test("FAQ text decodes &amp; (the live glitch on 15 category pages)", () => {
  assert.equal(faqTextFromHtml("What is the LED &amp; Lighting price in Pakistan?"), "What is the LED & Lighting price in Pakistan?");
  assert.equal(faqTextFromHtml("Body Kits &amp;amp; Extensions"), "Body Kits & Extensions");
});

test("FAQ text decodes dashes, quotes, number codes and drops tags", () => {
  assert.equal(faqTextFromHtml("From Rs 1,499 &ndash; it&#x27;s <strong>on</strong> each&nbsp;listing&#46;"), "From Rs 1,499 – it's on each listing.");
  assert.equal(faqTextFromHtml("&ldquo;Fits&rdquo; &unknown; stays"), "“Fits” &unknown; stays");
});

test("category page uses the helper for its FAQ questions and answers", () => {
  const s = readFileSync(new URL("../storecraft-store/components/store/CategoryPageChrome.jsx", import.meta.url), "utf8");
  assert.match(s, /const q = faqTextFromHtml\(m\[1\]\);/);
  assert.match(s, /const a = faqTextFromHtml\(m\[2\]\);/);
});
