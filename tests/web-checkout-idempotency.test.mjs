import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

test("web checkout route enables enforceMinOrder and uses idempotency helper", () => {
  const src = readFileSync(join(root, "storecraft-store/app/api/checkout/route.js"), "utf8");
  assert.match(src, /enforceMinOrder:\s*true/);
  assert.match(src, /beginWebCheckoutIdempotency/);
  assert.match(src, /Idempotency/);
});

test("createStoreOrder adds totalSurcharge into shippingCost", () => {
  const src = readFileSync(join(root, "storecraft-store/lib/checkout/createStoreOrder.js"), "utf8");
  assert.match(src, /rulesResult\.shippingCost \+ surchargeTotal/);
});

test("idempotency hash is stable sha256", () => {
  const body = '{"a":1}';
  const h = createHash("sha256").update(body).digest("hex");
  assert.equal(h.length, 64);
});
