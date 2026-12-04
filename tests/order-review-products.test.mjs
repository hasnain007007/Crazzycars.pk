/**
 * Post-delivery review page: product dropdown must never be empty for real orders.
 * Order lines store `productId` (not `product`); the submit check must match too.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../storecraft-store/${p}`, import.meta.url), "utf8");

test("review page reads productId (fallback product) and fills slug from the catalogue", () => {
  const page = read("app/review/[orderId]/page.jsx");
  assert.match(page, /String\(it\.productId \|\| it\.product \|\| ""\)/);
  assert.doesNotMatch(page, /productId: it\.product \? String\(it\.product\)/);
  assert.match(page, /Product\.find\(/);
  assert.match(page, /byName\.get\(l\.name\.toLowerCase\(\)\)/);
});

test("submit API matches the order line by productId / slug / exact name", () => {
  const api = read("app/api/reviews/submit/route.js");
  assert.match(api, /const pid = String\(it\.productId \|\| it\.product \|\| ""\)\.trim\(\);/);
  assert.match(api, /!pid && !slug && productName && lineName === productName/);
});

test("form never shows an empty product dropdown", () => {
  const form = read("components/store/OrderReviewForm.jsx");
  assert.match(form, /if \(!products\.length\) \{/);
});
