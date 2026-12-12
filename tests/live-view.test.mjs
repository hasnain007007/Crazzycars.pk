/** Admin › Live view: map page, its API, and the links into it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("live API keeps rupees from staff and counts carts in the last 10 minutes", () => {
  const src = read("storecraft-admin/app/api/live/route.js");
  assert.match(src, /hasCapability\(user, "canViewFinancials"\)/);
  assert.match(src, /sales: canMoney \? Math\.round\(sales\) : null/);
  assert.match(src, /avgOrder: canMoney/);
  assert.match(src, /BEHAVIOUR_WINDOW_MS = 10 \* 60_000/);
  assert.match(src, /checkoutStage: \{ \$regex: \/\^checkout_\/ \}/);
  assert.match(src, /withoutDemo\(/);
  assert.doesNotMatch(src, /^export const (?!dynamic)/m, "route files may only export handlers/config");
});

test("live page: map + visitors by city/country, linked from sidebar and dashboard", () => {
  const view = read("storecraft-admin/components/live/LiveView.jsx");
  assert.match(view, /useLivePresence\(\)/);
  assert.match(view, /Where visitors are/);
  assert.match(view, /Customer behaviour/);
  assert.match(view, /isForeign/);
  assert.match(view, /!hidden \? \(?\s*<Stat\s+label="Total sales"/);
  assert.match(read("storecraft-admin/components/layout/Sidebar.jsx"), /href: "\/live", label: "Live view"/);
  assert.match(read("storecraft-admin/components/layout/Topbar.jsx"), /prefix: "\/live", title: "Live view"/);
  assert.match(read("storecraft-admin/components/dashboard/DashboardView.jsx"), /<Link href="\/live" className="dsh-btn"/);
  const map = read("storecraft-admin/components/live/LiveMap.jsx");
  assert.match(map, /crazzycars-logo\.png/);
  assert.match(map, /SHOP = \{ lat: 32\.0729838, lng: 74\.1939213 \}/, "shop pin is Gujranwala");
});

test("to-do card groups rows and shows money only from the API", () => {
  const src = read("storecraft-admin/components/dashboard/TodayAndTodo.jsx");
  for (const g of ["Do today", "Follow up", "When you have time"]) assert.ok(src.includes(g), g);
  for (const k of ["confirm", "advance", "ship", "stuck", "carts", "reviews", "stock"]) assert.match(src, new RegExp(`\\b${k}: \\(n\\)`));
  assert.match(src, /group: "later"/);
});
