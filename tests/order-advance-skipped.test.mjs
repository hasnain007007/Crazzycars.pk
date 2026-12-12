/** Orders sent to the courier without the booking advance move on instead of staying "Advance pending". */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { advanceSkipped, resolveAdvanceBadge } from "../storecraft-admin/lib/advancePaymentBadge.js";
import { orderMoney } from "../storecraft-admin/lib/orderMoney.js";

const base = { paymentStatus: "unpaid", payment: { advanceRequired: 300, paidAmount: 0 } };

test("unpaid advance is still due while the order waits to be booked", () => {
  for (const orderStatus of ["pending", "confirmed", "processing", "packed"]) {
    assert.equal(resolveAdvanceBadge({ ...base, orderStatus })?.kind, "pending", orderStatus);
    assert.equal(advanceSkipped({ ...base, orderStatus }), false, orderStatus);
  }
});

test("once with the courier (or finished) the advance is no longer shown as due", () => {
  for (const orderStatus of ["shipped", "delivered", "returned", "cancelled"]) {
    assert.equal(resolveAdvanceBadge({ ...base, orderStatus }), null, orderStatus);
  }
  // Booked (tracking number) but status not moved yet
  assert.equal(resolveAdvanceBadge({ ...base, orderStatus: "confirmed", trackingNumber: "22595920000823" }), null);
});

test("a paid advance still shows as received", () => {
  const paid = { ...base, orderStatus: "shipped", paymentStatus: "partial", payment: { advanceRequired: 300, paidAmount: 300 } };
  assert.equal(resolveAdvanceBadge(paid)?.kind, "received");
});

test("order journey marks the skipped advance and moves to the next step", () => {
  const src = readFileSync(new URL("../storecraft-admin/components/orders/OrderJourney.jsx", import.meta.url), "utf8");
  assert.match(src, /const advanceWaived = advanceUnpaid && advanceSkipped\(order\)/);
  assert.match(src, /skipped: advanceWaived/);
  assert.match(src, /booking advance, so the courier collects the full \$\{rupees\(j\.money\.due\)\}/);
});

test("journey money: exact total, paid and amount still to collect", () => {
  const items = [{ quantity: 2 }, { quantity: 1 }];
  // COD, advance skipped: courier collects the whole total
  assert.deepEqual(orderMoney({ pricing: { total: 2449 }, paymentStatus: "unpaid", items }), {
    total: 2449, paid: 0, due: 2449, items: 3, fromCourier: 0,
  });
  // Advance paid (partial): courier collects the rest
  const partial = orderMoney({ pricing: { total: 2449 }, paymentStatus: "partial", payment: { amount: 2449, paidAmount: 300 } });
  assert.equal(partial.paid, 300);
  assert.equal(partial.due, 2149);
  // Fully paid: nothing to collect
  assert.equal(orderMoney({ pricing: { total: 5000 }, paymentStatus: "paid" }).due, 0);
  // Courier settlement amount is reported as-is
  assert.equal(orderMoney({ pricing: { total: 5000 }, paymentStatus: "paid", courierSettlement: { codCollected: 4999.6 } }).fromCourier, 5000);
  // Older orders with a top-level total; paid more than total never goes negative
  assert.equal(orderMoney({ total: 1000, paymentStatus: "partial", payment: { paidAmount: 1500 } }).due, 0);
});

test("journey shows the amounts on its steps", () => {
  const src = readFileSync(new URL("../storecraft-admin/components/orders/OrderJourney.jsx", import.meta.url), "utf8");
  assert.match(src, /Collects \$\{rupees\(money\.due\)\}/);
  assert.match(src, /\$\{rupees\(advance\)\} due/);
  assert.match(src, /to come/);
  assert.match(src, /note2: !voided && cod/, "collect line only for cash-on-delivery orders");
});
