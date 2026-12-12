/**
 * Coupon rules shared by admin and the website: start dates, one use per customer,
 * share links, and the build-time policy guard that blocked website deploys.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const read = (p) => readFileSync(path.join(root, p), "utf8");

const storeCompute = await import(path.join(root, "storecraft-store/lib/couponCompute.js"));
const adminCompute = await import(path.join(root, "storecraft-admin/lib/couponCompute.js"));
const once = await import(path.join(root, "storecraft-store/lib/couponOncePerCustomer.js"));
const link = await import(path.join(root, "storecraft-store/lib/couponLink.js"));
const share = await import(path.join(root, "storecraft-admin/lib/couponShareLink.js"));

const base = { status: "active", discountType: "percentage", discountValue: 10, minOrderAmount: 0, usageLimit: 0, usedCount: 0 };

test("a code with a future start date doesn't work yet, on the website and in admin", () => {
  for (const { computeCouponDiscount } of [storeCompute, adminCompute]) {
    const future = computeCouponDiscount({ ...base, startsAt: new Date(Date.now() + 3600e3) }, 5000);
    assert.equal(future.valid, false);
    assert.match(future.message, /isn't active yet/);
    const started = computeCouponDiscount({ ...base, startsAt: new Date(Date.now() - 3600e3) }, 5000);
    assert.equal(started.valid, true);
    assert.equal(started.discount, 500);
  }
});

test("one-use-per-customer matches the same phone typed any way", () => {
  const rx = once.phoneSuffixRegex("0300-1234567");
  for (const stored of ["03001234567", "923001234567", "+92 300 1234567", "0300 123 4567"]) {
    assert.ok(rx.test(stored), stored);
  }
  assert.ok(!rx.test("03001234568"));
  assert.equal(once.phoneSuffixRegex("12345"), null);
});

test("one-use-per-customer asks Mongo for non-cancelled orders with that code", async () => {
  let seen = null;
  const Order = { exists: async (q) => ((seen = q), { _id: 1 }) };
  assert.equal(await once.couponUsedByPhone(Order, "eid10", "03001234567"), true);
  assert.equal(seen.couponCode, "EID10");
  assert.deepEqual(seen.orderStatus, { $ne: "cancelled" });
  assert.equal(await once.couponUsedByPhone(Order, "EID10", ""), false);
});

test("checkout refuses a once-per-customer code already used by that phone", () => {
  const src = read("storecraft-store/lib/checkout/createStoreOrder.js");
  assert.match(src, /coupon\.oncePerCustomer && \(await couponUsedByPhone\(Order, code, phone\)\)/);
  assert.match(src, /COUPON_ALREADY_USED/);
});

test("share links: ?coupon= or ?discount=, only safe code characters", () => {
  assert.equal(link.couponFromSearch("?coupon=eid10"), "EID10");
  assert.equal(link.couponFromSearch("?utm_source=fb&discount=SORRY-300"), "SORRY-300");
  assert.equal(link.couponFromSearch("?coupon=<script>"), "");
  assert.equal(link.couponFromSearch("?coupon=A"), "");
  assert.equal(link.couponFromSearch(""), "");
  assert.equal(share.couponShareLink("EID10", "https://crazzycars.pk/"), "https://crazzycars.pk/?coupon=EID10");
  assert.equal(link.couponFromSearch(new URL(share.couponShareLink("EID10")).search), "EID10");
});

test("website build guard passes (a failing guard stops every Coolify deploy)", () => {
  const out = execFileSync("node", [path.join(root, "storecraft-store/scripts/check-policy-literals.mjs")], { encoding: "utf8" });
  assert.match(out, /Policy literal guard passed/);
});

test("admin and website coupon models stay in step", () => {
  for (const f of ["storecraft-admin/lib/models/Coupon.model.js", "storecraft-store/lib/models/Coupon.model.js"]) {
    const src = read(f);
    assert.match(src, /startsAt: \{ type: Date, default: null \}/, f);
    assert.match(src, /oncePerCustomer: \{ type: Boolean, default: false \}/, f);
  }
});
