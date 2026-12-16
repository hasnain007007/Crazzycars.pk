/** "See it on your car" (/try-on) and the flight into the cart. */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { CAR_FIT, CAR_REAR_FIT } from "../storecraft-store/lib/tryOn/cars.js";
import { TRY_ON_PARTS, TRY_ON_PLACES, partPicture, tryOnPartFor } from "../storecraft-store/lib/tryOn/parts.js";
import { dotsOf, flipShape, hits, moveDot, moveShape, otherSide, placesFor, resizeShape, shapesOnCar, shapesOnOwnPhoto } from "../storecraft-store/lib/tryOn/shapes.js";
import { TRY_ON_PUBLIC } from "../storecraft-store/lib/tryOn/public.mjs";
import { REAL_CAR_CUT_HEIGHT, REAL_CAR_REAR_HEIGHT } from "../storecraft-store/lib/realCars.js";

const store = path.join(import.meta.dirname, "../storecraft-store");
const read = (f) => fs.readFileSync(path.join(store, f), "utf8");
const part = (name, slug = "") => tryOnPartFor({ name, slug });

test("products get the picture of the part they are", () => {
  for (const [name, want] of [
    ["Honda Civic X 2016–2021 Carbon-look Batman front splitter", "lip-batman"],
    ["Kia Sportage 2019–2024 Red-centre front splitter", "lip-red"],
    ["Kia Sportage 2019–2024 White-centre front splitter", "lip-white"],
    ["Kia Sportage 2019–2024 Smooth black front splitter", "lip-smooth"],
    ["Universal Front Splitter Spike D5 Carbon Fiber Canard 3PCS", "lip-winged"],
    ["Honda Civic Rebirth Front Spike Splitter Canard 3PCS", "lip-finned"],
    ["Honda City GM 2009–2020 Red-line side skirts 4-piece set", "sill-red"],
    ["Honda City GM 2009–2020 Carbon-look side skirts", "sill-carbon"],
    ["Honda Civic X 2016-2021 Side Splitter ABS", "sill-black"],
    ["Car Rear Bumper Splitter Cut Style Universal Lip", "rear-cut"],
    ["Suzuki Liana Carbon-look Batman rear splitter pair", "rear-batman"],
    ["Honda Civic X 2016-2021 Batman Style Side Mirror Cover", "mirror-batman"],
    ["Haval H6 Batman Style Side Mirror Cover", "mirror-black"],
    ["Toyota Corolla E140 2009–2012 Carbon Side Mirror Cover", "mirror-carbon"],
    ["Honda Civic Rebirth 2012–2015 Carbon Window Quarter Covers Pair", "louver-wing"],
    ["Honda City 2020–2026 Carbon Door Handle Cover ABS", "handle-carbon"],
  ])
    assert.equal(part(name), want, name);
});

test("no picture is shown for parts we cannot show honestly", () => {
  for (const name of [
    "Complete Body Kit – Front Splitter Side Skirts Rear Lip",
    "Toyota Corolla 2014-2026 Interior Door Handle Carbon Fiber Trims 4PCS",
    "Honda City RGB Side Mirror Indicator (LED Dynamic Mirror Lights)",
    "Honda City 2010-2020 Mugen Style Trunk Lip Spoiler",
    "X Card Car Hanging Air Freshener Rear Mirror Perfume",
    "Universal Carbon Fiber Steering Wheel Cover Trims Anti-Slip 2PCS",
    "MG Logo Seat Belt Clip 2pcs Set",
  ])
    assert.equal(part(name), "", name);
});

test("every part has its picture and a place", () => {
  const places = new Set(TRY_ON_PLACES.map((p) => p.id));
  for (const [id, p] of Object.entries(TRY_ON_PARTS)) {
    assert.ok(places.has(p.place), id);
    assert.equal(id.split("-")[0], p.place, "the page reads the place from the name");
    assert.ok(fs.existsSync(path.join(store, "public", partPicture(id))), id);
  }
  assert.equal(partPicture("../x"), "");
  assert.equal(partPicture("toString"), "");
});

test("every real car photo has measured points, inside the picture", () => {
  assert.deepEqual(Object.keys(CAR_FIT).sort(), Object.keys(REAL_CAR_CUT_HEIGHT).sort());
  assert.deepEqual(Object.keys(CAR_REAR_FIT).sort(), Object.keys(REAL_CAR_REAR_HEIGHT).sort());
  for (const slug of Object.keys(CAR_FIT)) {
    const tall = (REAL_CAR_CUT_HEIGHT[slug] / 960) * 100;
    assert.ok(placesFor(slug).includes("lip"), slug);
    for (const id of Object.keys(TRY_ON_PARTS))
      for (const s of shapesOnCar(slug, id)) {
        const pts = s.kind === "long" ? s.pts : [[s.cx, s.cy]];
        for (const [x, y] of pts) assert.ok(x >= -1 && x <= 101 && y >= 0 && y <= tall + 1, `${slug} ${id} ${x},${y}`);
      }
  }
  assert.deepEqual(shapesOnCar("no-such-car", "lip-red"), []);
  assert.deepEqual(shapesOnCar("constructor", "lip-red"), []);
});

test("parts on the shopper's own photo can be moved, sized, turned and copied", () => {
  for (const id of Object.keys(TRY_ON_PARTS)) {
    const [s] = shapesOnOwnPhoto(id, 0.75);
    assert.ok(hits(moveShape(s, 3, 2), ...(s.kind === "box" ? [s.cx + 3, s.cy + 2] : [s.pts[1][0] + 3, s.pts[1][1] + 1.5])), id);
    assert.deepEqual(flipShape(flipShape(s)), s);
    const twice = otherSide(otherSide(s));
    assert.equal(JSON.stringify(dotsOf(twice).flat().map(Math.round)), JSON.stringify(dotsOf(s).flat().map(Math.round)));
    assert.ok(dotsOf(resizeShape(s, 1.1)).flat().every(Number.isFinite));
  }
  const [lip] = shapesOnOwnPhoto("lip-red", 0.75);
  const crossed = moveDot(lip, 0, 99, 50);
  assert.ok(crossed.pts[0][0] < crossed.pts[1][0], "dots keep their order, so the part never folds");
});

test("the shopper's photo never leaves the phone", () => {
  const page = read("components/try-on/TryOn.jsx");
  const calls = [...page.matchAll(/fetch\(([^,)]*)/g)].map((m) => m[1]);
  assert.deepEqual(calls, ["`/api/try-on?car=${encodeURIComponent(carSlug"]);
  assert.doesNotMatch(page, /FormData|XMLHttpRequest|sendBeacon|method:\s*"P/);
});

test("the cart opens even when nothing flies, and Buy now skips the flight", () => {
  const cart = read("context/CartContext.jsx");
  assert.match(cart, /if \(flight\.wait\) window\.setTimeout\(\(\) => setOpen\(true\), flight\.wait\);\s*else setOpen\(true\);/);
  assert.match(read("components/store/ProductDetailMedico.jsx"), /addToCart\(\{ openCart: false, fly: false \}\)/);
  assert.match(read("components/store/MotionEffects.jsx"), /prefers-reduced-motion: reduce\)"\)\.matches\) return undefined/);
});

test("the try-on page is closed, so nothing sends customers there", () => {
  assert.equal(TRY_ON_PUBLIC, false);
  assert.match(read("next.config.mjs"), /TRY_ON_PUBLIC \? \[\] : \[\{ source: "\/try-on", destination: "\/cars", permanent: false \}\]/);
  // Every file that links to the page asks the switch first.
  const linking = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(path.join(store, dir), { withFileTypes: true })) {
      const f = `${dir}/${e.name}`;
      if (e.isDirectory()) walk(f);
      else if (/\.(jsx?|mjs)$/.test(e.name) && !f.includes("/try-on/") && /["'`]\/try-on(?!\/)/.test(read(f))) linking.push(f);
    }
  };
  ["app", "components", "lib"].forEach(walk);
  assert.ok(linking.length >= 5);
  for (const f of linking) assert.match(read(f), /TRY_ON_PUBLIC/, f);
});
