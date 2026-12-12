/** Orders sent to the courier without the booking advance move on instead of staying "Advance pending". */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { advanceSkipped, resolveAdvanceBadge } from "../storecraft-admin/lib/advancePaymentBadge.js";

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
  assert.match(src, /Sent without the booking advance, so the full amount is collected on delivery/);
});
