import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { computeAdvancePaymentDiscount } from "@/lib/freeDelivery";
import { offeredPrepaidMethod } from "@/lib/pakistaniPaymentMethods";
const read = (p) => readFileSync(new URL(`../storecraft-store/${p}`, import.meta.url), "utf8");
const cart = read("components/store/CartDrawer.jsx");
const stage = read("components/store/ProductPhotoStage.jsx");
const css = read("app/globals.css");

test("the cart's saving is the checkout's own sum, and is never promised when checkout would not give it", () => {
  assert.match(cart, /computeAdvancePaymentDiscount\(\{/);
  assert.match(cart, /paymentMethod: offeredPrepaidMethod\(paymentMethods\)/);
  // Normal pages get no account numbers, only "they are set".
  assert.equal(offeredPrepaidMethod({ cod: { enabled: true }, jazzcash: { enabled: true, accountNumber: "", hasAccountDetails: true } }), "jazzcash");
  assert.equal(offeredPrepaidMethod({ cod: { enabled: true }, easypaisa: { enabled: true, accountNumber: "", hasAccountDetails: false } }), undefined);
  assert.equal(offeredPrepaidMethod({ cod: { enabled: true }, jazzcash: { enabled: false, hasAccountDetails: true } }), undefined);
  assert.equal(offeredPrepaidMethod(undefined), undefined);
  assert.match(cart, /hasBodyKit: items\.some\(/);
  const pay = { advancePaymentDiscountEnabled: true, advancePaymentDiscountPercent: 4 };
  const save = (o) => Math.round(computeAdvancePaymentDiscount({ amountAfterCoupon: 1549, paymentMethod: "jazzcash", storePayment: pay, ...o }).discount);
  assert.equal(save(), 62);
  assert.equal(save({ hasBodyKit: true }), 0);
  assert.equal(save({ paymentMethod: undefined }), 0);
  assert.equal(save({ storePayment: { ...pay, advancePaymentDiscountEnabled: false } }), 0);
});

test("photo gestures leave page scrolling and videos alone", () => {
  assert.match(css, /\.pg\[data-photo\] \{ touch-action: pan-y; \}/);
  assert.match(stage, /if \(!isPhoto \|\| e\.pointerType === "mouse"/);
  assert.match(stage, /aria-label="Close zoom"/);
});

test("closed sections stay in the page for Google; the tapped one stays under the finger", () => {
  const pdp = read("components/store/ProductDetailMedico.jsx");
  assert.match(pdp, /className="cc-fold"\s*\n\s*data-open=\{isOpen \? "" : undefined\}/);
  assert.match(pdp, /inert=\{!isOpen\}/);
  assert.match(pdp, /holdInPlace\(e\.currentTarget\)/);
});

test("a removed product can come back, and confetti shows once per order", () => {
  assert.match(cart, /replaceItems\(next\)/);
  assert.match(read("components/store/CheckoutSuccessView.jsx"), /oncePerSession\(`celebrated_\$\{key\}`/);
});

test("listing cards open without a full page reload, so the photo can grow from shop, category and car pages", () => {
  const card = readFileSync(new URL("../storecraft-store/components/store/ServerProductCard.jsx", import.meta.url), "utf8");
  assert.equal(card.split("<Link prefetch={false} href={href}").length - 1, 2);
  assert.doesNotMatch(card, /<a href=\{href\}/);
});
