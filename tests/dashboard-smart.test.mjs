/**
 * Smart dashboard: city mapping, projection, deep links, API shape.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cityCoords, cityKey, projectToMap, PK_OUTLINE } from "../storecraft-admin/lib/pkGeo.js";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("real order cities (incl. owner's spellings) land on the map", () => {
  for (const c of ["Mirpurkhas", "Sheikhpura", "Quetta", "Gilgit", "Sialkot", "Narowal", "Layyah", "Charsadda",
    "Islamabad", "Karachi", "LAHORE", "Lahore Cantt", "D.G. Khan", "Rahim Yar Khan", "Mandi Bahauddin", "Wah Cantt"]) {
    assert.ok(cityCoords(c), `${c} should map`);
  }
  assert.equal(cityKey("Sheikhpura"), "sheikhupura");
  assert.equal(cityCoords("Atlantis"), null);
});

test("projection keeps Pakistan inside the map box", () => {
  for (const [lng, lat] of PK_OUTLINE) {
    const [x, y] = projectToMap(lat, lng, 520, 470);
    assert.ok(x >= 0 && x <= 520 && y >= 0 && y <= 470, `${lng},${lat}`);
  }
  const [kx, ky] = projectToMap(...cityCoords("Karachi"), 520, 470);
  const [ix, iy] = projectToMap(...cityCoords("Islamabad"), 520, 470);
  assert.ok(ky > iy && ix > kx, "Karachi is south-west of Islamabad");
});

test("smart API: to-do links, funnel order, map + heatmap + repeat; separate from core KPIs", () => {
  const api = read("storecraft-admin/app/api/dashboard/smart/route.js");
  for (const href of ["/orders?view=awaitingCustomer", "/orders?view=advanceUnpaid", "/orders?view=toShip", "/orders?view=stuck", "/abandoned-carts", "/orders?view=reviewDue"]) {
    assert.ok(api.includes(`href: "${href}"`), href);
  }
  assert.match(api, /"visitors".*\n.*"carts".*\n.*"checkout".*\n.*"orders".*\n.*"delivered"/);
  assert.match(api, /heatmap: heat/);
  assert.match(api, /if \(!user\) return NextResponse\.json\(\{ success: false, error: "Unauthorized" \}, \{ status: 401 \}\)/);
  const view = read("storecraft-admin/components/dashboard/DashboardView.jsx");
  assert.match(view, /fetch\(`\/api\/dashboard\/smart\?\$\{queryString\}`/);
  assert.match(view, /<GeoCard\s+map=\{smart\?\.map\}/);
  assert.match(view, /<TodoCard\s+actions=\{smart\?\.actions\}/);
  assert.match(view, /<FunnelCard funnel=\{smart\?\.funnel\}/);
});

test("orders page opens on the view/status from a dashboard link", () => {
  const p = read("storecraft-admin/components/orders/OrdersPage.jsx");
  assert.match(p, /useState\(\(\) => \(searchParams\.get\("status"\) \|\| "all"\)/);
  assert.match(p, /return VIEW_LABELS\[v\] \? v : "all"/);
  // every pipeline step is a real API view with its own count
  const api = read("storecraft-admin/app/api/orders/route.js");
  for (const key of ["awaitingCustomer", "advanceUnpaid", "toShip", "withCourier", "stuck", "returned", "reviewDue"]) {
    assert.match(p, new RegExp(`key: "${key}"`), `pipeline/label ${key}`);
    assert.match(api, new RegExp(`${key}: view[A-Z]\\w+`), `count ${key}`);
  }
  // view filters are merged with $and so a search box $or is never overwritten
  assert.match(api, /const addClause = \(clause\) => \{\n\s+filter\.\$and = \[\.\.\.\(filter\.\$and \|\| \[\]\), clause\]/);
});

test("chart compares with the previous period; staff keep order counts but not rupees", async () => {
  const api = read("storecraft-admin/app/api/dashboard/route.js");
  assert.match(api, /salesTrendPrior = buckets\.map/);
  assert.match(api, /shiftDayKey\(karachiDayKey\(b\.from\), -prior\.days\)/);
  const { stripFinancialDashboardData } = await import("../storecraft-admin/lib/permissions.js");
  const data = stripFinancialDashboardData({
    salesTrend: [{ date: "2026-12-01", revenue: 5000, orders: 2, visitors: 40 }],
    salesTrendPrior: [{ date: "2026-11-01", revenue: 3000, orders: 1, visitors: 30 }],
  });
  assert.deepEqual(data.salesTrend, [{ date: "2026-12-01", orders: 2, visitors: 40 }]);
  assert.deepEqual(data.salesTrendPrior, [{ date: "2026-11-01", orders: 1, visitors: 30 }]);
  assert.equal(data.financialsHidden, true);
});
