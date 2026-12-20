import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("every admin cancel path puts stock back through applyCancelStock", () => {
  for (const p of [
    "storecraft-admin/app/api/orders/[id]/route.js",
    "storecraft-admin/app/api/orders/bulk/route.js",
    "storecraft-admin/app/api/orders/[id]/wa-action/route.js",
  ]) {
    const src = read(p);
    assert.match(src, /import \{ applyCancelStock \} from "@\/lib\/orderStock"/, p);
    assert.match(src, /await applyCancelStock\(order, prevStatus, /, p);
  }
});

test("only orders not yet with the courier get stock back", () => {
  const src = read("storecraft-admin/lib/orderStock.js");
  assert.match(src, /PRE_COURIER_STATUSES = new Set\(\["pending", "confirmed", "processing", "packed"\]\)/);
  assert.match(src, /next === "cancelled" && PRE_COURIER_STATUSES\.has\(prev\) && !order\.stockRestoredAt/);
  assert.match(src, /prev === "cancelled" && next !== "cancelled" && order\.stockRestoredAt/);
});

test("checkout and walk-in sales record what they took from stock", () => {
  assert.match(read("storecraft-store/lib/checkout/createStoreOrder.js"), /stockMoves: stockReversals\.map/);
  assert.match(read("storecraft-admin/app/api/orders/route.js"), /\$set: \{ stockMoves \}/);
  for (const p of ["storecraft-admin/lib/models/Order.model.js", "storecraft-store/lib/models/Order.model.js"]) {
    const src = read(p);
    assert.match(src, /stockMoves:/, p);
    assert.match(src, /stockRestoredAt:/, p);
  }
});
