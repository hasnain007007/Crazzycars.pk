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
