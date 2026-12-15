import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCatalogIndex, searchCatalogIndex } from "../storecraft-store/lib/catalogSearch.js";

let n = 0;
const p = (name, categories = [], extra = {}) => ({
  _id: String((n += 1)),
  name,
  slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  categories: categories.map((c) => ({ name: c })),
  createdAt: new Date(2026, 0, n),
  ...extra,
});
const civicX = { compatibleCars: [{ make: "Honda", model: "Civic", yearFrom: 2016, yearTo: 2021 }] };
const docs = [
  p("Toyota Corolla 2008-2013 TPE Floor Mats", ["Floor Mats"]),
  p("Toyota Corolla 2022-2024 Sports Body Kit", ["Body Kits & Extensions"]),
  p("Honda Civic X RS Style Trunk Spoiler", ["Spoilers & Diffusers"], civicX),
  p("Honda Civic X Smooth Black Front Splitter", ["Splitters & Side Skirts"], { ...civicX, tags: ["civic spoiler", "gli"] }),
  p("Honda Civic 2022 Metal Key Cover", ["Key Covers & Key Chains"]),
  p("Jetour Dashing 5D Zinc-Leather Key Cover", ["Key Covers & Key Chains"]),
  p("Hyundai Santa Fe Batman Front Splitter", ["Splitters & Side Skirts"]),
  p("Honda Civic Batman Style Side Mirror Covers", ["Side Mirror Covers"]),
  p("MG Logo Seat Belt Clip 2pcs Set", ["Interior"]),
  p("Lion Style Car Perfume", ["Hanging Perfumes"]),
  p("Lime Green H11 LED Fog Light Bulbs (Pair)- Universal", ["LED Headlights & Bulbs"], { articleNo: "CC-FOG-H11" }),
];
const index = buildCatalogIndex(docs);
const find = (q, opts) => {
  const r = searchCatalogIndex(index, q, opts);
  return { ...r, names: r.ids.map((id) => docs.find((d) => d._id === id).name) };
};

test("misspelt cars and parts are corrected, and the shopper is told", () => {
  assert.equal(find("carola").correctedQuery, "corolla");
  assert.equal(find("carola").names.length, 2);
  assert.equal(find("civc").correctedQuery, "civic");
  assert.equal(find("korolla floor mat").names[0], "Toyota Corolla 2008-2013 TPE Floor Mats");
  assert.equal(find("spliter").correctedQuery, "splitter");
  assert.equal(find("civic").correctedQuery, "");
});

test("parts the shop does not stock return nothing instead of look-alikes", () => {
  for (const q of ["horn", "seat cover", "seat covers", "dash cam", "android panel", "car cover", "white horn", "santro"]) {
    const r = find(q);
    assert.deepEqual([r.match, r.names, r.correctedQuery], ["none", [], ""], q);
  }
});

test("every word has to match, and a tag alone does not make a splitter a spoiler", () => {
  assert.deepEqual(find("civic spoiler").names, ["Honda Civic X RS Style Trunk Spoiler"]);
  assert.deepEqual(find("key cover civic").names, ["Honda Civic 2022 Metal Key Cover"]);
  assert.equal(find("mirror cover").names.length, 1);
});

test("singular, plural, joined and synonym spellings find the same parts", () => {
  assert.deepEqual(find("floor mats").ids, find("floormat").ids);
  assert.deepEqual(find("key cover").ids, find("key covers").ids);
  assert.deepEqual(find("fog lamp").ids, find("foglights").ids);
  assert.equal(find("air freshener").names[0], "Lion Style Car Perfume");
  assert.equal(find("coro").names.length, 2, "half-typed word");
});

test("a car with no such part shows that car's parts, labelled as closest", () => {
  const r = find("civic horn");
  assert.equal(r.match, "related");
  assert.ok(r.names.length && r.names.every((x) => /Civic/.test(x)));
  assert.deepEqual(find("civic perfume").names, ["Lion Style Car Perfume"], "the part wins over the car");
});

test("years narrow the result to parts that fit them", () => {
  assert.deepEqual(find("corolla 2012").names, ["Toyota Corolla 2008-2013 TPE Floor Mats"]);
  assert.ok(find("civic 2018").names.every((x) => /Civic X/.test(x)));
  assert.equal(find("corolla 1994").match, "related");
});

test("article numbers, empty intent and page filters", () => {
  assert.equal(find("cc-fog").names.length, 1);
  assert.equal(find("car accessories").match, "all");
  assert.equal(find("!!!").match, "none");
  assert.deepEqual(find("corolla", { allowed: new Set(["2"]) }).ids, ["2"]);
});

test("the shop page, the API and the dropdown use the same search", async () => {
  const { readFileSync } = await import("node:fs");
  const read = (f) => readFileSync(new URL(`../storecraft-store/${f}`, import.meta.url), "utf8");
  assert.match(read("lib/productSearch.js"), /await searchCatalog\(/);
  assert.match(read("app/api/products/suggest/route.js"), /await searchCatalog\(/);
  assert.match(read("components/store/ShopListingLayout.jsx"), /Ask on WhatsApp/);
});
