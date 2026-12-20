/**
 * ORD-2026-00753: advance Rs 600 on a Rs 7,750 order, then a Rs 4,000 item added.
 * PostEx was booked with the old remaining (7,150) instead of 11,150.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { partialRemainingCod, refreshUnpaidBookingAdvance } from "../storecraft-admin/lib/codRemaining.js";
import { resolvePostexCodAmount, parsePostexOrderDetail } from "../storecraft-admin/lib/postex.js";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

const order753 = {
  paymentStatus: "partial",
  paymentMethod: "cod",
  payment: { paidAmount: 600, amount: 600, remainingCod: 7150 },
  pricing: { subtotal: 11500, shippingCost: 250, total: 11750 },
};

test("remaining COD comes from the current total, not the old saved number", () => {
  assert.equal(partialRemainingCod(order753, 11750), 11150);
  assert.equal(partialRemainingCod(order753), 11150);
  assert.equal(resolvePostexCodAmount(order753, {}, {}), 11150);
});

test("both booking boxes fill in the fresh remaining amount", () => {
  for (const f of [
    "storecraft-admin/components/orders/OrderDetail.jsx",
    "storecraft-admin/components/runcourier/RunCourierBookingPanel.jsx",
  ]) {
    const src = read(f);
    assert.match(src, /status === "partial"\) return partialRemainingCod\(order, orderTotal\)/, f);
  }
});

test("editing items on a partly paid order updates the saved remaining", () => {
  const src = read("storecraft-admin/app/api/orders/[id]/route.js");
  assert.match(src, /order\.payment\.remainingCod = freshRemaining/);
});

test("booking saves the amount sent to PostEx and warns when it differs", () => {
  const src = read("storecraft-admin/app/api/postex/create-shipment/route.js");
  assert.match(src, /order\.postexCodAmount = bookedCod/);
  assert.match(src, /bookedCod !== freshDue/);
  const label = read("storecraft-admin/app/api/postex/label/route.js");
  assert.match(label, /bookingOptions: \{ codAmount: booked\.cod \}/);
});

test("PostEx tracking reply keeps the COD amount", () => {
  const r = parsePostexOrderDetail(
    { statusCode: "200", dist: { trackingNumber: "27595920000850", invoicePayment: "7150.00", items: 1 } },
    "27595920000850"
  );
  assert.equal(r.invoicePayment, 7150);
});

test("booking with a different amount is refused unless confirmed", async () => {
  const { codAmountMismatch } = await import("../storecraft-admin/lib/codRemaining.js");
  assert.equal(codAmountMismatch(11150, 11150), null);
  assert.equal(codAmountMismatch(undefined, 11150), null);
  const m = codAmountMismatch(7150, 11150);
  assert.equal(m.code, "COD_AMOUNT_MISMATCH");
  assert.equal(m.due, 11150);
  for (const f of [
    "storecraft-admin/app/api/postex/create-shipment/route.js",
    "storecraft-admin/app/api/runcourier/create-shipment/route.js",
  ]) {
    const src = read(f);
    assert.match(src, /if \(!body\.confirmCodDifference\)/, f);
    assert.match(src, /codAmountMismatch\(body\.codAmount, freshDue\)/, f);
  }
  for (const f of [
    "storecraft-admin/components/orders/OrderDetail.jsx",
    "storecraft-admin/components/postex/PostexApp.jsx",
    "storecraft-admin/components/runcourier/RunCourierBookingPanel.jsx",
  ]) {
    assert.match(read(f), /COD_AMOUNT_MISMATCH/, f);
  }
});

test("courier delivered: short collection stays partial with the amount still owed", async () => {
  const { applyCourierDeliveredPayment } = await import("../storecraft-admin/lib/codRemaining.js");
  const o = structuredClone(order753);
  const r = applyCourierDeliveredPayment(o, { collected: 7150, source: "PostEx" });
  assert.equal(r.short, 4000);
  assert.equal(o.paymentStatus, "partial");
  assert.equal(o.payment.paidAmount, 7750);
  assert.equal(o.payment.remainingCod, 4000);
  const full = { paymentStatus: "unpaid", paymentMethod: "cod", payment: {}, pricing: { total: 7749 } };
  applyCourierDeliveredPayment(full, { collected: null, source: "Run Courier" });
  assert.equal(full.paymentStatus, "paid");
  assert.equal(full.payment.paidAmount, 7749);
});

test("courier-reported delivery is never blocked by the unpaid advance check", async () => {
  const { assertCodAdvanceAllowsStatus } = await import("../storecraft-admin/lib/codAdvanceGate.js");
  const o = { paymentMethod: "cod", paymentStatus: "unpaid", payment: { advanceRequired: 600, advanceMode: "booking", advancePolicyVersion: 2, paidAmount: 0 }, pricing: { total: 7749 } };
  assert.equal(assertCodAdvanceAllowsStatus(o, "delivered", { courierReported: true }).ok, true);
  for (const f of ["storecraft-admin/app/api/orders/sync-live/route.js", "storecraft-admin/app/api/runcourier/track-bulk/route.js", "storecraft-admin/app/api/postex/track-bulk/route.js", "storecraft-admin/lib/postexWebhook.js", "storecraft-admin/lib/runcourierWebhook.js"]) {
    const src = read(f);
    assert.match(src, /assertCodAdvanceAllowsStatus\(order, mapped, \{ courierReported: true \}\)/, f);
    assert.match(src, /applyCourierDeliveredPayment\(/, f);
  }
});

test("courier sync loads history before adding to it (no wiped timelines)", () => {
  for (const f of ["storecraft-admin/app/api/orders/sync-live/route.js", "storecraft-admin/app/api/runcourier/track-bulk/route.js", "storecraft-admin/app/api/postex/track-bulk/route.js"]) {
    const src = read(f);
    const sel = src.match(/\.select\(\s*(?:\/\/[^\n]*\n\s*)?"([^"]+)"/)[1];
    for (const k of ["statusHistory", "timeline", "payment", "pricing"]) assert.ok(sel.split(" ").includes(k), `${f} ${k}`);
  }
});

test("unpaid COD order edited above Rs 10,000: advance moves to the Rs 1,000 tier", () => {
  const order = {
    paymentStatus: "unpaid",
    pricing: { total: 16248 },
    payment: { advanceMode: "booking", advanceRequired: 600, remainingCod: 7649, paidAmount: 0, advanceMaxPercent: 0 },
  };
  assert.equal(refreshUnpaidBookingAdvance(order), true);
  assert.equal(order.payment.advanceRequired, 1000);
  assert.equal(order.payment.remainingCod, 15248);
  assert.equal(refreshUnpaidBookingAdvance(order), false);
});

test("advance is left alone once paid, or for product % advances", () => {
  const partial = { paymentStatus: "partial", pricing: { total: 16248 }, payment: { advanceMode: "booking", advanceRequired: 600, paidAmount: 600 } };
  assert.equal(refreshUnpaidBookingAdvance(partial), false);
  const product = { paymentStatus: "unpaid", pricing: { total: 16248 }, payment: { advanceMode: "product", advanceRequired: 5000, advanceMaxPercent: 30 } };
  assert.equal(refreshUnpaidBookingAdvance(product), false);
  assert.equal(product.payment.advanceRequired, 5000);
});
