import test from "node:test";
import assert from "node:assert/strict";
import { decodeReviewPhoto } from "../storecraft-store/lib/reviewPhoto.js";
import { suggestedReply } from "../storecraft-admin/lib/reviewSuggestedReply.js";

test("review photos: only real JPEG data within the size limit is accepted", () => {
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(2000, 1)]);
  assert.ok(decodeReviewPhoto(`data:image/jpeg;base64,${jpeg.toString("base64")}`));
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(2000, 1)]);
  assert.equal(decodeReviewPhoto(`data:image/jpeg;base64,${png.toString("base64")}`), null);
  assert.equal(decodeReviewPhoto(`data:image/svg+xml;base64,${jpeg.toString("base64")}`), null);
  const huge = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(1_600_000, 1)]);
  assert.equal(decodeReviewPhoto(`data:image/jpeg;base64,${huge.toString("base64")}`), null);
});

test("suggested reply fits the rating and never promises things we can't keep", () => {
  const good = suggestedReply({ rating: 5, reviewer: { name: "Ali Khan" }, productName: "Civic X trims" });
  assert.match(good, /^Thank you, Ali!/);
  const bad = suggestedReply({ rating: 1, reviewer: { name: "" }, productName: "LED bulbs" });
  assert.match(bad, /sorry/i);
  assert.match(bad, /return policy/);
  assert.doesNotMatch(bad + good, /refund guaranteed|free replacement/i);
});

test("GA4 admin purchase: tagged order_source=admin, keyed by order number, PKR", async () => {
  const { buildAdminPurchasePayload } = await import("../storecraft-admin/lib/ga4MeasurementProtocol.js");
  const p = buildAdminPurchasePayload({
    _id: "abc123",
    orderNumber: "ORD-2026-00900",
    pricing: { total: 5249, shippingCost: 250 },
    items: [{ productId: "p1", name: "LED bulbs", unitPrice: 4999, quantity: 1 }],
  });
  const ev = p.events[0];
  assert.equal(ev.name, "purchase");
  assert.equal(ev.params.transaction_id, "ORD-2026-00900");
  assert.equal(ev.params.order_source, "admin");
  assert.equal(ev.params.currency, "PKR");
  assert.equal(ev.params.value, 5249);
  assert.equal(p.client_id, "admin.abc123");
});
