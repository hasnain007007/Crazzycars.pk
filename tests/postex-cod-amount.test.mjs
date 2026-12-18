/**
 * ORD-2026-00753: advance Rs 600 on a Rs 7,750 order, then a Rs 4,000 item added.
 * PostEx was booked with the old remaining (7,150) instead of 11,150.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { partialRemainingCod } from "../storecraft-admin/lib/codRemaining.js";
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
