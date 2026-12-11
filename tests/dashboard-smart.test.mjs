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
  for (const href of ["/orders?status=pending", "/orders?status=shipped", "/abandoned-carts", "/orders?view=reviewDue"]) {
    assert.ok(api.includes(`href: "${href}"`), href);
  }
  assert.match(api, /"visitors".*\n.*"carts".*\n.*"checkout".*\n.*"orders".*\n.*"delivered"/);
  assert.match(api, /heatmap: heat/);
  assert.match(api, /if \(!user\) return NextResponse\.json\(\{ success: false, error: "Unauthorized" \}, \{ status: 401 \}\)/);
  const view = read("storecraft-admin/components/dashboard/DashboardView.jsx");
  assert.match(view, /fetch\(`\/api\/dashboard\/smart\?\$\{queryString\}`/);
  assert.match(view, /<LiveMapSection map=\{smart\?\.map\}/);
  // the flat SVG map stays as the no-WebGL fallback
  assert.match(read("storecraft-admin/components/dashboard/LiveMapSection.jsx"), /if \(!webgl\) return <PakistanOrdersMap /);
  assert.match(view, /<ActionCenterCard /);
});

test("orders page opens on the view/status from a dashboard link", () => {
  const p = read("storecraft-admin/components/orders/OrdersPage.jsx");
  assert.match(p, /useState\(\(\) => \(searchParams\.get\("status"\) \|\| "all"\)/);
  assert.match(p, /SAVED_VIEWS\.some\(\(x\) => x\.key === v\)/);
});
