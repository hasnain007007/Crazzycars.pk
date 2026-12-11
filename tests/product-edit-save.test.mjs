import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  validateProductActivePublishGate,
  isSystemMarkerTag,
} from "../storecraft-admin/lib/productPublishGate.js";
import { validateProductPricing } from "../storecraft-admin/lib/productPriceRules.js";

const live = {
  name: "Toyota Corolla Altis Facelift App-Controlled RGB Fog Light DRL Bezels (Pair)",
  shortDescription: "Plug-and-play RGB bezels",
  longDescription: "<p>App controlled.</p>",
  articleNo: "CC-FOG-COR-RGB",
  tags: ["product-banner-pack", "published-from-draft"],
};

test("system marker tag published-from-draft does not trip the draft gate", () => {
  assert.equal(isSystemMarkerTag("published-from-draft"), true);
  assert.equal(isSystemMarkerTag("draft"), false);
  assert.deepEqual(validateProductActivePublishGate(live), { ok: true });
});

test("real draft / placeholder copy is still blocked", () => {
  assert.equal(validateProductActivePublishGate({ ...live, tags: ["draft"] }).ok, false);
  assert.equal(validateProductActivePublishGate({ ...live, name: "Placeholder bezel" }).ok, false);
  assert.equal(
    validateProductActivePublishGate({ ...live, longDescription: "Price pending from supplier" }).ok,
    false
  );
});

test("sale price typed before the new regular price is rejected (autosave must wait)", () => {
  // The exact pair from the report: new sale 13499 while regular is still 7499.
  const r = validateProductPricing({ regularPrice: 7499, salePrice: 13499 });
  assert.equal(r.ok, false);
  assert.match(r.error, /must be lower than the regular price/);
  // Once the regular price is raised, the same sale price is fine.
  assert.equal(validateProductPricing({ regularPrice: 16999, salePrice: 13499 }).ok, true);
  // null / "" = no sale.
  assert.equal(validateProductPricing({ regularPrice: 7499, salePrice: null }).ok, true);
});

test("editor pauses autosave on an invalid price pair and does not stack toasts", () => {
  const src = readFileSync(
    new URL("../storecraft-admin/components/products/ProductEditor.jsx", import.meta.url),
    "utf8"
  );
  const effect = src.slice(src.indexOf("const priceCheck = validateProductPricing"), src.indexOf("autosaveTimerRef.current = setTimeout"));
  assert.match(effect, /if \(!priceCheck\.ok\)/);
  assert.match(effect, /setAutoSaveState\("paused"\)/);
  assert.match(src, /toast\.error\(String\(json\.error\), \{ id: "product-autosave-error" \}\)/);
});

test("PUT route lets an already-live product save when its gate issue is pre-existing", () => {
  const src = readFileSync(
    new URL("../storecraft-admin/app/api/products/[id]/route.js", import.meta.url),
    "utf8"
  );
  assert.match(src, /const gateBefore = wasActive \? validateProductActivePublishGate\(existing\) : null;/);
  // Snapshot must be taken before the body is applied to `existing`.
  assert.ok(src.indexOf("const gateBefore") < src.indexOf("existing.name = name;"));
  assert.match(src, /!publishGate\.ok && !alreadyLiveWithSameIssue/);
});

test("fitment row with no generation link gets the only fitting catalog generation on save", async () => {
  const { normalizeFitmentRow } = await import("../storecraft-admin/lib/normalizeFitmentOnSave.js");
  const corollas = [
    { _id: "e140", name: "Corolla", generation: "E140", yearFrom: 2009, yearTo: 2014 },
    { _id: "e170", name: "Corolla", generation: "E170–E210", yearFrom: 2014, yearTo: 2026 },
    { _id: "e120", name: "Corolla", generation: "E120", yearFrom: 2002, yearTo: 2008 },
    { _id: "cross", name: "Corolla Cross", generation: "", yearFrom: 2020, yearTo: 2026 },
  ];
  const byMake = new Map([["toyota", corollas]]);
  // The live CC-FOG-COR-RGB row.
  const row = { make: "Toyota", model: "Corolla", generationId: null, generationLabel: "Local facelift", yearFrom: 2018, yearTo: 2026 };
  const out = normalizeFitmentRow(row, byMake);
  assert.equal(out.generationId, "e170");
  assert.equal(out.generationLabel, "Local facelift", "owner's label is kept");

  // Spans two generations → stays unlinked (never defaults to the first).
  const wide = normalizeFitmentRow({ ...row, yearFrom: 2010, yearTo: 2020 }, byMake);
  assert.equal(wide.generationId, null);

  // Already linked → untouched.
  const linked = { ...row, generationId: "e140" };
  assert.equal(normalizeFitmentRow(linked, byMake).generationId, "e140");
});

test("'Yaris' rows link to Yaris, not ambiguous with 'Yaris Cross'", async () => {
  const { resolveGenerationId } = await import("../storecraft-admin/lib/fitmentGeneration.js");
  const toyota = [
    { _id: "yaris", name: "Yaris", nickname: "Toyota Yaris (2020–Present)", yearFrom: 2020, yearTo: 2026 },
    { _id: "ycross", name: "Yaris Cross", nickname: "Toyota Yaris Cross (2020–2026)", yearFrom: 2020, yearTo: 2026 },
  ];
  assert.equal(resolveGenerationId("Toyota", "Yaris", 2020, 2026, toyota).generationId, "yaris");
  assert.equal(resolveGenerationId("Toyota", "Yaris Cross", 2020, 2026, toyota).generationId, "ycross");
});
