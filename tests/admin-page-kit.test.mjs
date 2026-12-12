/**
 * Shared admin page kit + the number fixes that came with it
 * (dashboard order count, sales report line totals).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ordersByDay } from "../storecraft-admin/lib/dashboardMetrics.js";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("dashboard counts only live orders, same as the Sales report", () => {
  const at = "2026-12-10T08:00:00Z";
  const map = ordersByDay([
    { createdAt: at, orderStatus: "delivered", pricing: { total: 1000 } },
    { createdAt: at, orderStatus: "cancelled", pricing: { total: 500 } },
    { createdAt: at, orderStatus: "returned", pricing: { total: 700 } },
  ]);
  const row = [...map.values()][0];
  assert.equal(row.orders, 3, "every placed order still counted for conversion");
  assert.equal(row.live, 1);
  assert.equal(row.booked, 1000);

  const api = read("storecraft-admin/app/api/dashboard/route.js");
  assert.match(api, /periodOrders: summary\.nonVoidOrders,/);
  assert.match(api, /priorPeriodOrders: priorSummary \? priorSummary\.nonVoidOrders : null,/);
  assert.equal((api.match(/orders \+= row\.live;/g) || []).length, 2, "chart and prior line both use live orders");
});

test("sales report falls back to price × quantity when a line total was never saved", () => {
  const api = read("storecraft-admin/app/api/reports/sales/route.js");
  assert.match(api, /"\$items\.total",\s*\{ \$multiply: \[\{ \$ifNull: \["\$items\.unitPrice", 0\] \}, \{ \$ifNull: \["\$items\.quantity", 1\] \}\] \}/);
  assert.doesNotMatch(api, /\$sum: "\$items\.total"/);
});

test("list pages share one header, number row and button style", () => {
  const pages = [
    "storecraft-admin/components/customers/CustomersPage.jsx",
    "storecraft-admin/components/invoices/InvoicesPage.jsx",
    "storecraft-admin/components/categories/CategoriesPage.jsx",
    "storecraft-admin/components/abandoned-carts/AbandonedCartsPage.jsx",
    "storecraft-admin/app/(admin)/catalog/products/page.jsx",
    "storecraft-admin/components/reports/SalesReport.jsx",
    "storecraft-admin/components/settings/SettingsPage.jsx",
  ];
  for (const p of pages) {
    const src = read(p);
    assert.match(src, /from "@\/components\/ui\/AdminPage"/, p);
    assert.match(src, /<PageHeader/, p);
    assert.doesNotMatch(src, /uppercase tracking-wide/, `${p}: no shouty uppercase labels`);
  }
  const css = read("storecraft-admin/app/globals.css");
  // Closed row menus and screen-reader labels must not widen the page on phones.
  assert.match(css, /\.adm-menu:not\(\[open\]\) > \.adm-menu-list \{ display: none; \}/);
  assert.match(css, /\.adm-table-wrap \{ overflow-x: auto; position: relative; \}/);
});

test("settings: grouped menu, every section listed once, deep link by name", () => {
  const src = read("storecraft-admin/components/settings/SettingsPage.jsx");
  const tabs = src.match(/const TABS = \[([\s\S]*?)\];/)[1].match(/"[^"]+"/g);
  const hints = src.match(/const TAB_HINTS = \[([\s\S]*?)\];/)[1].match(/"[^"]+"/g);
  assert.equal(hints.length, tabs.length, "one hint per section");
  const groups = src.match(/const TAB_GROUPS = \[([\s\S]*?)\n\];/)[1];
  const used = [...groups.matchAll(/tabs: \[([\d, ]+)\]/g)].flatMap((m) => m[1].split(",").map(Number));
  assert.deepEqual([...used].sort((a, b) => a - b), tabs.map((_, i) => i), "each section in exactly one group");
  assert.match(src, /searchParams\.set\("section", tabSlug\(i\)\)/);
});
