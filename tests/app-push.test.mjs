import assert from "node:assert/strict";
import { describe, it } from "node:test";

await import("./alias-loader.mjs");
const { orderPushMessage, buildPushMessages, deadTokens, isExpoPushToken, sendOrderStatusPush } = await import(
  "../storecraft-admin/lib/appPush.js"
);

const order = { _id: "abc123", orderNumber: "ORD-2026-00900", orderStatus: "shipped", courier: "postex", trackingNumber: "PX123" };

describe("app order notifications", () => {
  it("tells the customer the news in plain words", () => {
    assert.deepEqual(orderPushMessage(order), {
      title: "Your order is on its way",
      body: "ORD-2026-00900 has been sent with PostEx. Tracking number: PX123.",
    });
    assert.match(orderPushMessage({ ...order, orderStatus: "confirmed" }).body, /is confirmed/);
    assert.match(orderPushMessage({ ...order, orderStatus: "delivered" }).body, /delivered/);
    assert.match(orderPushMessage({ ...order, orderStatus: "cancelled" }).body, /0328 4010007/);
  });
  it("stays quiet for back-office steps", () => {
    for (const s of ["pending", "processing", "packed", "returned", "disputed"]) {
      assert.equal(orderPushMessage({ ...order, orderStatus: s }), null, s);
    }
  });
  it("sends one message per phone, opening the order", () => {
    const msgs = buildPushMessages(order, ["ExponentPushToken[a]", "ExponentPushToken[a]", "not-a-token", "ExpoPushToken[b]"]);
    assert.equal(msgs.length, 2);
    assert.equal(msgs[0].data.url, "https://crazzycars.pk/orders/abc123");
    assert.equal(isExpoPushToken("fcm-raw-token"), false);
  });
  it("forgets phones that removed the app", () => {
    const msgs = buildPushMessages(order, ["ExponentPushToken[a]", "ExponentPushToken[b]"]);
    const tickets = [{ status: "ok" }, { status: "error", details: { error: "DeviceNotRegistered" } }];
    assert.deepEqual(deadTokens(msgs, tickets), ["ExponentPushToken[b]"]);
  });
  it("does nothing, and never throws, when there is no app customer", async () => {
    let called = false;
    const r = await sendOrderStatusPush({ ...order, customer: {} }, { fetchImpl: () => { called = true; } });
    assert.deepEqual(r, { sent: 0 });
    assert.equal(called, false);
  });
});
