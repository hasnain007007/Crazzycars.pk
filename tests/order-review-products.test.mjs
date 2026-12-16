/**
 * Post-delivery review page: the product must never be missing for real orders.
 * Order lines store `productId` (not `product`); the submit check must match too.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../storecraft-store/${p}`, import.meta.url), "utf8");

test("order products read productId (fallback product) and come from the catalogue", () => {
  const lib = read("lib/orderReviewProducts.js");
  assert.match(lib, /String\(it\.productId \|\| it\.product \|\| ""\)/);
  assert.match(lib, /Product\.find\(/);
  assert.match(lib, /byName\.get\(l\.name\.toLowerCase\(\)\)/);
  assert.match(read("app/review/[orderId]/page.jsx"), /orderReviewProducts\(order\)/);
});

test("submit API matches the order line by productId / slug / exact name", () => {
  const api = read("app/api/reviews/submit/route.js");
  assert.match(api, /const pid = String\(it\.productId \|\| it\.product \|\| ""\)\.trim\(\);/);
  assert.match(api, /!pid && !slug && productName && lineName === productName/);
});

test("form explains itself instead of showing an empty product", () => {
  const form = read("components/store/OrderReviewForm.jsx");
  assert.match(form, /if \(!products\.length && !alreadyReviewed\) \{/);
});

test("no rating is chosen for the customer", () => {
  assert.match(read("components/store/OrderReviewForm.jsx"), /defaultRating = 0/);
});
