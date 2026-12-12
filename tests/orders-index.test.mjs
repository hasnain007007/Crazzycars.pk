/** Admin › Orders list laid out like Shopify's: columns that fold to fit, restored options, metrics bar. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CHECK_W, DEFAULT_COLUMNS, ORDER_COLUMNS, fitColumns } from "../storecraft-admin/lib/orderColumns.js";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const ids = (cols) => cols.map((c) => c.id);
const sumMin = (list) => list.reduce((a, id) => a + ORDER_COLUMNS.find((c) => c.id === id).min, CHECK_W);

test("options that were hidden earlier can be turned back on as columns", () => {
  for (const id of ["waiting", "city", "phone", "method", "paymethod", "tags", "device"]) {
    const col = ORDER_COLUMNS.find((c) => c.id === id);
    assert.ok(col, `${id} column exists`);
    assert.equal(col.default, false, `${id} is off until picked`);
    assert.ok(!DEFAULT_COLUMNS.includes(id));
  }
  assert.ok(ORDER_COLUMNS.find((c) => c.id === "order").always);
  assert.equal(new Set(ids(ORDER_COLUMNS)).size, ORDER_COLUMNS.length, "column ids are unique");
});

test("fitColumns keeps priority order, never drops Order, and folds what does not fit", () => {
  const all = fitColumns(DEFAULT_COLUMNS, 5000);
  assert.equal(DEFAULT_COLUMNS[0], "order");
  assert.deepEqual(ids(all.shown), DEFAULT_COLUMNS);
  assert.equal(all.folded.length, 0);

  // Exactly enough room for every default column (a 1440px screen has ~1173px).
  const need = sumMin(DEFAULT_COLUMNS);
  assert.ok(need <= 1173, `default columns fit a 1440px screen (need ${need})`);
  assert.equal(fitColumns(DEFAULT_COLUMNS, need).folded.length, 0);

  const tight = fitColumns(DEFAULT_COLUMNS, need - 1);
  assert.ok(tight.folded.length >= 1);
  assert.equal(tight.shown[0].id, "order");
  assert.equal(tight.shown.length + tight.folded.length, DEFAULT_COLUMNS.length);

  const tiny = fitColumns(DEFAULT_COLUMNS, 50);
  assert.deepEqual(ids(tiny.shown), ["order"], "Order stays even when nothing else fits");

  const noFit = fitColumns(DEFAULT_COLUMNS, 300, false);
  assert.equal(noFit.folded.length, 0, "with Fit to screen off, the table scrolls instead");

  const unknownWidth = fitColumns(["city"], 0);
  assert.deepEqual(ids(unknownWidth.shown), ["order", "city"]);
});

test("real order numbers (ORD-2026-00004) get a wide enough Order column", () => {
  // "#ORD-2026-00004" measures 124px at 13px/550 plus 20px of cell padding.
  assert.ok(ORDER_COLUMNS.find((c) => c.id === "order").min >= 144);
});

test("orders metrics API: Karachi days, permission check, no demo orders", () => {
  const src = read("storecraft-admin/app/api/orders/metrics/route.js");
  assert.match(src, /canViewOrders/);
  assert.match(src, /withoutDemo\(/);
  for (const k of ["orders", "items", "returns", "sent", "delivered", "timeToSend"]) assert.match(src, new RegExp(`\\b${k}\\b`));
  assert.doesNotMatch(src, /^export const (?!dynamic)/m, "route files may only export handlers/config");
});

test("orders page: filters live in the URL, '/' focuses search, selection resets on a new list", () => {
  const page = read("storecraft-admin/components/orders/OrdersPage.jsx");
  assert.match(page, /router\.replace\(/);
  assert.match(page, /e\.key !== "\/"/);
  assert.match(page, /PREFS_KEY = "cc-orders-list-v1"/);
  assert.match(page, /selectionKey=\{/);
  const table = read("storecraft-admin/components/orders/OrdersTable.jsx");
  assert.match(table, /if \(selFor !== selectionKey\)/);
  const filters = read("storecraft-admin/components/orders/OrderFilters.jsx");
  assert.match(filters, /export function searchKind\(/);
});

test("the customer cell shows the city under the name (no extra column width needed)", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../storecraft-admin/components/orders/OrdersTable.jsx", import.meta.url), "utf8");
  assert.match(src, /showCity && r\.place \? \(\s*<span className="op-cust-city"/);
  assert.match(src, /showCity=\{!shown\.some\(\(c\) => c\.id === "city"\)\}/, "no duplicate when the City column is on");
  assert.ok(DEFAULT_COLUMNS.indexOf("customer") >= 0);
});
