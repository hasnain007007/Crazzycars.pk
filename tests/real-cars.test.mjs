import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { BANNER_CARS, CATEGORY_CARS, REAL_CAR_CUT_HEIGHT, REAL_CAR_REAR_HEIGHT, realCarCutout, realCarPhoto } from "../storecraft-store/lib/realCars.js";
import { REAL_CAR_CREDITS } from "../storecraft-store/lib/realCarCredits.js";
import { carPlaceFor } from "../storecraft-store/lib/carPlace.js";
import { CRITICAL_CSS } from "../storecraft-store/lib/criticalCss.js";

const store = new URL("../storecraft-store/", import.meta.url);
const at = (p) => new URL(p, store);
const pub = (p) => at(`public${p}`);
const read = (p) => readFileSync(at(p), "utf8");

// Size of a .webp file, read from its header.
function webpSize(url) {
  const b = readFileSync(url);
  const kind = b.toString("latin1", 12, 16);
  if (kind === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  if (kind === "VP8L") {
    const n = b.readUInt32LE(21);
    return [(n & 0x3fff) + 1, ((n >>> 14) & 0x3fff) + 1];
  }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

test("every car has its pictures, with the sizes the pages reserve", () => {
  for (const [slug, height] of Object.entries(REAL_CAR_CUT_HEIGHT)) {
    assert.deepEqual(webpSize(pub(realCarPhoto(slug))), [640, 640], slug);
    const cut = realCarCutout(slug);
    assert.deepEqual(webpSize(pub(cut.src)), [960, height], slug);
    assert.equal(webpSize(pub(cut.small))[0], 360, slug);
  }
  for (const [slug, height] of Object.entries(REAL_CAR_REAR_HEIGHT)) assert.deepEqual(webpSize(pub(realCarCutout(slug, true).src)), [960, height], slug);
  assert.equal(realCarPhoto("no-such-car"), "");
  assert.equal(realCarCutout("toString"), null);
});

test("no picture lies in the folder without being used", () => {
  for (const f of readdirSync(pub("/real-cars")).filter((f) => f.endsWith(".webp"))) assert.ok(Object.hasOwn(REAL_CAR_CUT_HEIGHT, f.slice(0, -5)), f);
});

test("every car photo has its photographer and licence", () => {
  const credited = new Set(REAL_CAR_CREDITS.flatMap((c) => c.slugs));
  for (const slug of Object.keys(REAL_CAR_CUT_HEIGHT)) assert.ok(credited.has(slug), slug);
  for (const c of REAL_CAR_CREDITS) {
    assert.ok(c.title && c.by, JSON.stringify(c));
    assert.match(c.licence, /^(CC BY|CC BY-SA|CC0|Public domain)\b/i);
    assert.doesNotMatch(c.licence, /NC|ND/);
    assert.match(c.page, /^https:\/\//);
  }
  for (const f of ["components/home/HeroCars.jsx", "components/store/FitsCar.jsx", "components/store/CategoryHeroBanner.jsx", "components/store/StoreFooterMedico.jsx"])
    assert.match(read(f), /\/photo-credits/, f);
});

test("banner cars have light pictures and open a real car page", () => {
  for (const c of BANNER_CARS) {
    assert.ok(Object.hasOwn(REAL_CAR_CUT_HEIGHT, c.slug), c.id);
    assert.deepEqual(webpSize(pub(`/real-cars/banner/${c.id}-1500.webp`)), [1500, c.h], c.id);
    assert.ok(statSync(pub(`/real-cars/banner/${c.id}-820.webp`)).size < 110_000, `${c.id} is too heavy for phones`);
    assert.ok(existsSync(pub(`/real-cars/banner/${c.id}-thumb.webp`)), c.id);
    assert.match(c.face, /^[lr]$/);
  }
  for (const [category, c] of Object.entries(CATEGORY_CARS)) assert.ok(realCarCutout(c.slug, c.rear), category);
});

test("no computer-made car comes back", () => {
  for (const p of ["public/3d", "public/hero", "public/vehicle-photos", "lib/car3d", "components/store/car3d", "components/home/HeroStage.jsx"]) assert.ok(!existsSync(at(p)), p);
  assert.ok(!JSON.parse(read("package.json")).dependencies.three);
});

test("product names tell where the part goes", () => {
  const cases = {
    "Batman Style Side Mirror Cover – Toyota Vitz 2010-Present": "Side mirrors",
    "Honda Civic X 2016–2021 RS Style Trunk Spoiler": "Boot and rear bumper",
    "Honda Civic Rebirth 2012-2015 Complete Body Kit": "Bumper and side skirts",
    "Toyota Corolla Nike Style 2 Projector Headlights 2012-2014": "Front lights",
    "Honda Civic Back Bumper Aesthetic DRL 2018-2020": "Tail lights",
    "Honda City 2020-2026 Carbon Door Handle Cover Set": "Doors and windows",
    "Toyota Corolla 2014-2026 Interior Door Handle Carbon Fiber Trims 4PCS": "Inside the cabin",
    "Universal Hand Sewing Top Alcantara Steering Wheel Cover 1 Pc": "Inside the cabin",
    "Brembo Style Brake Caliper Covers – Universal Fit": "Wheels and brakes",
    "Dynamic Car Underglow RGB LED Underbody Kit": "Under the car",
    "X Card Car Hanging Air Freshener Rear Mirror Perfume": "",
    "Honda Civic 4 Button Premium Metal Key Cover": "",
    "Toyota Corolla 2015-2026 Accessories Bundle Deal Pack 1": "",
    "": "",
  };
  for (const [name, place] of Object.entries(cases)) assert.equal(carPlaceFor({ name }), place, name);
  assert.equal(carPlaceFor(null), "");
});

test("the banner's space is reserved before the full styles arrive", () => {
  assert.match(CRITICAL_CSS, /\.hc__stage\{/);
});
