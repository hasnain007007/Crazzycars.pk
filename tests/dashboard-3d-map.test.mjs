/**
 * Dashboard 3D Pakistan map: province borders, city → province lookup, and the
 * guard rails that keep three.js off other admin pages and the page scroll free.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PK_PROVINCES, provinceAt } from "../storecraft-admin/lib/pkProvinces.js";
import { cityCoords } from "../storecraft-admin/lib/pkGeo.js";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("all seven provinces / territories with real borders inside Pakistan's box", () => {
  assert.deepEqual(PK_PROVINCES.map((p) => p.id).sort(), ["AJK", "BA", "GB", "ICT", "KP", "PB", "SD"]);
  for (const p of PK_PROVINCES) {
    assert.ok(p.ring.length >= 30, `${p.id} has a detailed border (${p.ring.length} points)`);
    for (const [lng, lat] of p.ring) {
      assert.ok(lng > 60.5 && lng < 78 && lat > 23.5 && lat < 37.2, `${p.id} ${lng},${lat}`);
    }
  }
});

test("cities fall in the right province (ICT wins over Punjab)", () => {
  const expect = {
    Karachi: "SD", Hyderabad: "SD", Sukkur: "SD", Lahore: "PB", Sialkot: "PB", Multan: "PB", Rawalpindi: "PB",
    Islamabad: "ICT", Peshawar: "KP", Abbottabad: "KP", Quetta: "BA", Gwadar: "BA", Gilgit: "GB", Skardu: "GB",
    Muzaffarabad: "AJK", Mirpur: "AJK",
  };
  for (const [city, prov] of Object.entries(expect)) {
    const [lat, lng] = cityCoords(city);
    assert.equal(provinceAt(lat, lng), prov, city);
  }
  assert.equal(provinceAt(25.2, 55.3), null, "Dubai is not in Pakistan");
  assert.equal(provinceAt(null, null), null);
});

test("every city the dashboard knows lands inside a province border", () => {
  const src = read("storecraft-admin/lib/pkGeo.js");
  const names = [...src.slice(src.indexOf("const CITY_COORDS"), src.indexOf("const ALIASES")).matchAll(/([a-z]+): \[/g)].map((m) => m[1]);
  assert.ok(names.length > 100);
  const missing = names.filter((n) => {
    const c = cityCoords(n);
    return !c || !provinceAt(c[0], c[1]);
  });
  assert.deepEqual(missing, []);
});

test("three.js only loads on the dashboard map, client-side, with a flat-map fallback", () => {
  const section = read("storecraft-admin/components/dashboard/LiveMapSection.jsx");
  assert.match(section, /dynamic\(\(\) => import\("\.\/Pakistan3DMap"\), \{\s*ssr: false/);
  assert.match(section, /onFail=\{\(\) => setWebgl\(false\)\}/);
  const map = read("storecraft-admin/components/dashboard/Pakistan3DMap.jsx");
  for (const f of ["components/dashboard/DashboardView.jsx", "components/dashboard/KpiCards.jsx", "app/layout.js"]) {
    assert.doesNotMatch(read(`storecraft-admin/${f}`), /from "three"/, f);
  }
  // page scroll stays free: no wheel zoom, one finger scrolls on phones
  assert.match(map, /controls\.enableZoom = false/);
  assert.match(map, /touches = \{ ONE: null, TWO: THREE\.TOUCH\.DOLLY_ROTATE \}/);
  assert.match(map, /touchAction = "pan-y"/);
  // pauses off-screen / hidden tab and frees the GPU on unmount
  assert.match(map, /if \(!s\.visible \|\| document\.hidden\) return;/);
  assert.match(map, /renderer\.dispose\(\)/);
  assert.match(map, /prefers-reduced-motion/);
});

test("live visitors on the map come from the shared presence poll; abroad visitors are not plotted", () => {
  const section = read("storecraft-admin/components/dashboard/LiveMapSection.jsx");
  assert.match(section, /useLivePresence\(\)/);
  assert.match(section, /if \(cc && cc !== "PK"\) \{\s*abroad \+= 1;/);
  assert.match(read("storecraft-admin/components/dashboard/LiveUsersCard.jsx"), /export function useLivePresence\(\)/);
});
