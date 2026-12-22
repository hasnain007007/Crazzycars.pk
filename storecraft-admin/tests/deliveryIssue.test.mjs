import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyDeliveryIssue,
  buildDeliveryIssueMessage,
  classifyEventText,
  deriveDeliveryIssue,
  isDeliveredText,
  noteDeliveryIssueFromTracking,
  replySummary,
} from "../lib/deliveryIssue.js";

// Events are newest first, as fetchPostexTracking returns them. Texts are real PostEx wording.
const ev = (description, at) => ({ status: description, description, at });

test("PostEx wording is sorted into the right problem", () => {
  assert.equal(classifyEventText("Attempt Made: CNA(CUSTOMER NOT AVAILABLE)"), "not_available");
  assert.equal(classifyEventText("Attempt Made: RFD(REFUSED TO RECEIVE)"), "refused");
  assert.equal(classifyEventText("Attempt Made: ICA(INCOMPLETE ADDRESS)"), "address");
  assert.equal(classifyEventText("Attempt Made: HCR(HCR)"), "hold");
  assert.equal(classifyEventText("Attempt Made: customer not responding"), "phone");
  assert.equal(classifyEventText("Waiting for Return"), "return_started");
  assert.equal(classifyEventText("Return Process Initiated"), "return_started");
  assert.equal(classifyEventText("Return to LAHORE"), "return_started");
  assert.equal(classifyEventText("En Route to Merchant Warehouse"), "return_started");
  assert.equal(classifyEventText("Returned at Merchant Warehouse"), "returned");
  // Normal movement is not a problem
  for (const s of ["Waiting for Delivery", "Enroute for Delivery", "Arrived at Transit Hub LHE", "Departed to LAHORE", "At Crazzycars Warehouse"]) {
    assert.equal(classifyEventText(s), null, s);
  }
});

test("delivered is told apart from out-for-delivery", () => {
  assert.equal(isDeliveredText("Delivered"), true);
  assert.equal(isDeliveredText("Enroute for Delivery"), false);
  assert.equal(isDeliveredText("Waiting for Delivery"), false);
  assert.equal(isDeliveredText("Undelivered"), false);
});

test("a failed try gives an open problem with the courier's reason", () => {
  const d = deriveDeliveryIssue(
    [ev("Attempt Made: CNA(CUSTOMER NOT AVAILABLE)", "2026-12-20T15:00:00+05:00"), ev("Enroute for Delivery", "2026-12-20T09:00:00+05:00"), ev("Waiting for Delivery", "2026-12-19T20:00:00+05:00")],
    { status: "Attempted" }
  );
  assert.equal(d.type, "not_available");
  assert.equal(d.stage, "attempt");
  assert.equal(d.attempts, 1);
  assert.equal(d.reattempting, false);
  assert.match(d.reason, /CNA/);
});

test("rider out again after a failed try is marked as trying again", () => {
  const d = deriveDeliveryIssue(
    [ev("Enroute for Delivery"), ev("Attempt Made: RFD(REFUSED TO RECEIVE)"), ev("Enroute for Delivery")],
    { status: "Out For Delivery" }
  );
  assert.equal(d.type, "refused");
  assert.equal(d.reattempting, true);
});

test("a return keeps the reason it went back", () => {
  const d = deriveDeliveryIssue(
    [ev("Return to GUJRANWALA"), ev("Return Process Initiated"), ev("Waiting for Return"), ev("Attempt Made: RFD(REFUSED TO RECEIVE)"), ev("Attempt Made: CNA(CUSTOMER NOT AVAILABLE)")],
    { status: "Out for Return" }
  );
  assert.equal(d.type, "return_started");
  assert.equal(d.cause, "refused");
  assert.equal(d.attempts, 2);
  const back = deriveDeliveryIssue([ev("Returned at Merchant Warehouse"), ev("En Route to Merchant Warehouse"), ev("Waiting for Return")], { status: "Returned" });
  assert.equal(back.type, "returned");
});

test("delivered or normal movement gives no problem", () => {
  assert.equal(deriveDeliveryIssue([ev("Delivered"), ev("Attempt Made: CNA(CUSTOMER NOT AVAILABLE)")], { status: "Delivered" }), null);
  assert.equal(deriveDeliveryIssue([ev("Arrived at Transit Hub LHE"), ev("Departed to LAHORE")], { status: "En-Route to Lahore warehouse" }), null);
});

test("webhook with only a status line still notes a failed try", () => {
  const d = deriveDeliveryIssue([], { status: "Attempted" });
  assert.equal(d.type, "other_attempt");
});

function fakeOrder(extra = {}) {
  return { orderNumber: "ORD-TEST-1", orderStatus: "shipped", timeline: [], markModified() {}, ...extra };
}

test("storing: a new try reopens and asks for a new message; same try does not repeat", () => {
  const order = fakeOrder();
  const live1 = { status: "Attempted", events: [ev("Attempt Made: CNA(CUSTOMER NOT AVAILABLE)")] };
  const r1 = noteDeliveryIssueFromTracking(order, live1);
  assert.equal(r1.opened, true);
  assert.equal(order.timeline.length, 1);
  assert.match(order.timeline[0].title, /Customer not available/);

  order.deliveryIssue.messagedAt = new Date();
  const r2 = noteDeliveryIssueFromTracking(order, live1);
  assert.equal(r2.changed, false);
  assert.equal(order.timeline.length, 1, "no duplicate timeline line");
  assert.ok(order.deliveryIssue.messagedAt, "message mark kept for the same try");

  const live2 = { status: "Attempted", events: [ev("Attempt Made: RFD(REFUSED TO RECEIVE)"), ev("Enroute for Delivery"), ev("Attempt Made: CNA(CUSTOMER NOT AVAILABLE)")] };
  const r3 = noteDeliveryIssueFromTracking(order, live2);
  assert.equal(r3.opened, true);
  assert.equal(order.deliveryIssue.type, "refused");
  assert.equal(order.deliveryIssue.attempts, 2);
  assert.equal(order.deliveryIssue.messagedAt, null, "new try needs a new message");
  assert.equal(order.deliveryIssue.history.length, 1);
});

test("storing: delivered closes an open problem", () => {
  const order = fakeOrder({ deliveryIssue: { open: true, type: "not_available", key: "not_available|1" } });
  order.orderStatus = "delivered";
  const r = applyDeliveryIssue(order, null);
  assert.equal(r.closed, true);
  assert.equal(order.deliveryIssue.open, false);
  assert.equal(order.deliveryIssue.resolution, "delivered");
});

test("customer message fits the reason and includes the reply link and COD amount", () => {
  const order = {
    orderNumber: "ORD-2026-00900",
    shippingAddress: { name: "Ali Raza", phone: "03001234567" },
    items: [{ name: "Civic X Spoiler", quantity: 1 }],
    paymentMethod: "cod",
    postexCodAmount: 4700,
  };
  const msg = buildDeliveryIssueMessage(order, { type: "refused" }, { replyUrl: "https://crazzycars.pk/api/orders/x/delivery-reply?t=abc", courier: "PostEx" });
  assert.match(msg, /^Assalam o Alaikum Ali,/);
  assert.match(msg, /refused/);
  assert.match(msg, /Rs\. 4,700/);
  assert.match(msg, /delivery-reply\?t=abc/);
  assert.match(msg, /0328 4010007/);
  assert.doesNotMatch(msg, /\{|\}/);
  const addr = buildDeliveryIssueMessage(order, { type: "address" }, {});
  assert.match(addr, /landmark/);
  const back = buildDeliveryIssueMessage(order, { type: "returned" }, { trackUrl: "https://x" });
  assert.doesNotMatch(back, /Amount to pay/);
  assert.doesNotMatch(back, /Track your parcel/);
});

test("reply summary reads plainly", () => {
  assert.equal(replySummary({ choice: "will_receive", when: "tomorrow" }), "Will receive it: Tomorrow");
  assert.equal(replySummary({ choice: "not_wanted", reason: "price" }), "Does not want it: Price or delivery charge too high");
});

test("an order already delivered in our books never opens a problem", () => {
  const order = fakeOrder({ orderStatus: "delivered" });
  const r = noteDeliveryIssueFromTracking(order, { status: "Delivery Under Review", events: [ev("Attempt Made: SCO(SCO)")] });
  assert.equal(r.changed, false);
  assert.equal(order.deliveryIssue, undefined);
});
