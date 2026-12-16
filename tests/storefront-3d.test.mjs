import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { ALL_SPOTS, CAR_PARTS, CATEGORY_SPOTS, carPartFor } from "../storecraft-store/lib/car3d/parts.js";
import { CRITICAL_CSS } from "../storecraft-store/lib/criticalCss.js";

const store = new URL("../storecraft-store/", import.meta.url);
const read = (p) => readFileSync(new URL(p, store), "utf8");

test("product names land on the right place of the show car", () => {
  const cases = {
    "Batman Style Side Mirror Cover – Toyota Vitz 2010-Present": "mirrors",
    "Toyota Corolla 2014-2026 Side Mirror Sequential LED Indicators": "mirrors",
    "Honda Civic X 2016–2021 RS Style Trunk Spoiler": "spoiler",
    "Universal Rear Bumper Diffuser Carbon Fiber D2 Style 2PCS": "spoiler",
    "Honda Civic Rebirth 2012-2015 Complete Body Kit": "splitter",
    "Toyota Corolla Nike Style 2 Projector Headlights 2012-2014": "lights",
    "Honda Civic Back Bumper Aesthetic DRL 2018-2020": "tail",
    "Toyota Corolla 2014–2026 Rear Bumper LED Lights Pair (4 Designs)": "tail",
    "Honda City 2020-2026 Carbon Door Handle Cover Set": "side",
    "Toyota Corolla 2014-2026 Interior Door Handle Carbon Fiber Trims 4PCS": "cabin",
    "Universal Hand Sewing Top Alcantara Steering Wheel Cover 1 Pc": "cabin",
    "Brembo Style Brake Caliper Covers – Universal Fit": "wheels",
    "Dynamic Car Underglow RGB LED Underbody Kit": "glow",
  };
  for (const [name, spot] of Object.entries(cases)) assert.equal(carPartFor({ name }), spot, name);
});

test("products with no single place on a car get no 3D section", () => {
  for (const name of [
    "X Card Car Hanging Air Freshener Rear Mirror Perfume",
    "Golden Lion Car Dashboard Decoration Showpiece",
    "Honda Civic 4 Button Premium Metal Key Cover",
    "Toyota Corolla 2014-2026 TPE Floor Mats Premium",
    "Toyota Corolla 2015-2026 Accessories Bundle Deal Pack 1",
    "Air Compressor Dual Cylinder Full Kit With Box Auto Inflator Pump",
    "",
  ])
    assert.equal(carPartFor({ name }), null, name);
  assert.equal(carPartFor(null), null);
});

test("every place has its still picture and category links are category pages", () => {
  for (const s of ALL_SPOTS) assert.ok(existsSync(new URL(`public/hero/civic-part-${s.id}.webp`, store)), s.id);
  for (const id of Object.values(CATEGORY_SPOTS)) assert.ok(ALL_SPOTS.some((s) => s.id === id), id);
  for (const p of CAR_PARTS) assert.match(p.href, /^\/categories\/[a-z0-9-]+$/);
  for (const f of ["civic-x-phone.webp", "civic-x-wide.webp"]) assert.ok(statSync(new URL(`public/hero/${f}`, store)).size < 60_000, f);
  assert.ok(statSync(new URL("public/3d/civic.glb", store)).size < 800_000, "keep the car light");
});

test("three.js never joins the first page load", () => {
  for (const f of ["lib/car3d/parts.js", "components/store/car3d/useShowcar.js", "components/home/HeroStage.jsx", "components/store/pdp3d/PartOnCar.jsx", "components/store/car3d/CategoryCar.jsx"])
    assert.doesNotMatch(read(f), /^import[^\n]*(from "three|car3d\/showcar")/m, f);
  assert.match(read("components/store/car3d/useShowcar.js"), /await import\("@\/lib\/car3d\/showcar"\)/);
});

test("the car's licence credit is on every page that shows it", () => {
  for (const f of ["components/home/BrandHero.jsx", "components/store/pdp3d/PartOnCar.jsx", "components/store/CategoryHeroBanner.jsx"]) {
    assert.match(read(f), /Honda civic”[^]{0,220}Aldios/, f);
    assert.match(read(f), /creativecommons\.org\/licenses\/by\/4\.0/, f);
  }
});

test("the banner's space is reserved before the full styles arrive", () => {
  assert.match(CRITICAL_CSS, /\.h3d__stage\{/);
  assert.match(CRITICAL_CSS, /\.h3d__canvas\{opacity:0\}/);
  assert.match(CRITICAL_CSS, /\.cat-hero__car canvas\{opacity:0\}/);
});
