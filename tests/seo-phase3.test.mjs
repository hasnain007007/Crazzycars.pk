import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { demoteTitleHeading } from "../storecraft-store/lib/seo/headings.js";
import { buildPerCarTitleH1 } from "../storecraft-store/lib/seo/perCarTitle.js";
import { CITY_LANDING_SLUGS } from "../storecraft-store/lib/cityLandingPages.js";

test("description heading that repeats the product name becomes a bold line", () => {
  const html = "<h2>Honda City 2009–2021 Buttons</h2><p>x</p><h2>Key Features</h2>";
  const out = demoteTitleHeading(html, "Honda City 2009-2021 Buttons");
  assert.equal(out, "<p><strong>Honda City 2009–2021 Buttons</strong></p><p>x</p><h2>Key Features</h2>");
});

test("other headings are left alone", () => {
  const html = "<h2>Why Add Buttons?</h2>";
  assert.equal(demoteTitleHeading(html, "Honda City Buttons"), html);
});

test("per-car titles fit in 60 characters and keep the part name", () => {
  const p = {
    slug: "honda-civic-rebirth-2012-2016-carbon-look-side-skirts",
    compatibleVehicles: [{ slug: "x", make: "Honda", model: "Civic", generation: "Rebirth", yearFrom: 2012, yearTo: 2016 }],
  };
  const r = buildPerCarTitleH1(p);
  assert.ok(r.title.length <= 60, r.title);
  assert.match(r.title, /Side Skirts/);
  assert.match(r.title, /Price in Pakistan$/);
});

test("footer city links match the city pages", () => {
  const src = fs.readFileSync(new URL("../storecraft-store/components/store/StoreFooterMedico.jsx", import.meta.url), "utf8");
  const m = src.match(/const FOOTER_CITIES = \[([^\]]+)\]/);
  const cities = m[1].match(/"([^"]+)"/g).map((s) => s.slice(1, -1).toLowerCase());
  assert.deepEqual(cities, CITY_LANDING_SLUGS);
});

test("near-repeat headings count as repeats (starts with, or >80% the same)", async () => {
  const { isNearDuplicateHeading } = await import("../storecraft-store/lib/seo/headings.js");
  const h1 = "Toyota Corolla 2014-2026 Interior Door Handle Carbon Fiber Trims 4PCS";
  assert.equal(isNearDuplicateHeading(h1, "Toyota Corolla 2014-2026 Interior Door Handle Carbon Fiber Trims — 4 Piece Set"), true);
  assert.equal(isNearDuplicateHeading("Honda City Buttons", "Honda City Buttons for 2009-2021 models"), true);
  assert.equal(isNearDuplicateHeading(h1, "Key Features"), false);
  assert.equal(isNearDuplicateHeading(h1, "Why add carbon trims?"), false);
});
