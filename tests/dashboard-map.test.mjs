/**
 * Dashboard location map: province borders, city → province lookup, and the flat
 * SVG map (no WebGL / three.js anywhere in the admin).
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

test("location map is a hand-drawn SVG (2.5D tilt, no WebGL / three.js) with the shop pinned in Gujranwala", () => {
  const geo = read("storecraft-admin/components/dashboard/GeoCard.jsx");
  assert.match(geo, /import \{ PK_PROVINCES, provinceAt \} from "@\/lib\/pkProvinces"/);
  assert.match(geo, /<PakistanMap3D/);
  const map = read("storecraft-admin/components/dashboard/PakistanMap3D.jsx");
  assert.match(map, /<svg/);
  assert.doesNotMatch(map, /from "three"|getContext\("webgl|<canvas/);
  assert.match(map, /SHOP = \{ name: "Gujranwala", lat: 32\.07\d*, lng: 74\.19\d*/);
  assert.match(map, /\/brand\/crazzycars-logo\.png/);
  // reduced motion turns the tilt + arcs off
  assert.match(map, /prefers-reduced-motion/);
  const pkg = JSON.parse(read("storecraft-admin/package.json"));
  assert.equal(pkg.dependencies.three, undefined);
  // staff without money access never get per-city rupees
  assert.match(read("storecraft-admin/app/api/dashboard/smart/route.js"), /canMoney \? \{ \.\.\.row, booked: cityBooked \} : row/);
  const place = read("storecraft-admin/app/api/dashboard/place/route.js");
  assert.match(place, /canViewFinancials/);
});

test("live visitors come from one shared presence poll", () => {
  assert.match(read("storecraft-admin/components/dashboard/LiveNowCard.jsx"), /useLivePresence\(\)/);
  assert.match(read("storecraft-admin/components/dashboard/LiveUsersCard.jsx"), /export function useLivePresence\(\)/);
});
