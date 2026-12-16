import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { plainStaffNotes, scrubStaleProductBoilerplate } from "../storecraft-store/lib/scrubPolicyConflictCopy.js";
import { isMissingFileError, reloadOnceForMissingFile } from "../storecraft-store/lib/chunkReload.js";

const read = (p) => readFileSync(new URL(`../storecraft-store/${p}`, import.meta.url), "utf8");

test("staff notes on key covers become plain advice and still warn about fit", () => {
  for (const note of [
    "(catalogue fitment_verified=false)",
    "(owner-flagged fitment/grouping unresolved; catalogue fitment_verified=false; brand-only owner label — exact model/key not verified)",
  ]) {
    const html = `<p><strong>Fitment status:</strong> Held pending physical key-shape confirmation ${note}.</p>`;
    const out = scrubStaleProductBoilerplate(html);
    assert.doesNotMatch(out, /fitment_verified|Held pending|owner/i);
    assert.match(out, /<strong>Check your key first:<\/strong> Key shapes change by year/);
    assert.match(out, /photo of your key on WhatsApp/);
    assert.match(
      scrubStaleProductBoilerplate(`Fitment status: Held pending physical key-shape confirmation ${note}. About this listing`),
      /cover matches\. About this listing/
    );
  }
});

test("other staff wording is made plain, normal copy is untouched", () => {
  assert.equal(
    plainStaffNotes("sold by CrazzyCars.pk, founded in 2023; its current price in Pakistan is on this page."),
    "sold by CrazzyCars.pk, founded in 2023."
  );
  assert.match(plainStaffNotes("harness and lamps remain pending confirmation."), /not confirmed yet, so please ask us/);
  const same = "<p>Carbon look trim for Honda Civic X. Check your year before ordering.</p>";
  assert.equal(plainStaffNotes(same), same);
});

test("a missing page file reloads once, never in a loop, and other errors do not reload", () => {
  const store = {};
  let reloads = 0;
  const win = {
    sessionStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = v) },
    location: { reload: () => (reloads += 1) },
  };
  const err = Object.assign(new Error("Failed to load chunk /_next/static/chunks/a.js from module 1"), { name: "ChunkLoadError" });
  assert.equal(isMissingFileError(err), true);
  assert.equal(reloadOnceForMissingFile(err, win), true);
  assert.equal(reloadOnceForMissingFile(err, win), false);
  assert.equal(reloadOnceForMissingFile(new Error("x is not a function"), win), false);
  assert.equal(reloads, 1);
});

test("phone layout: filter sheet above the WhatsApp button, readable text, whole words in tables", () => {
  assert.match(read("components/store/ShopFiltersClient.jsx"), /fixed inset-0 z-\[9400\] lg:hidden/);
  const pdp = read("components/store/ProductDetailMedico.jsx");
  const grid = pdp.slice(pdp.indexOf('"product-trust-grid"'), pdp.indexOf('"product-trust-grid"') + 1800);
  assert.doesNotMatch(grid, /fontSize: 9\b/);
  const css = read("app/globals.css");
  assert.doesNotMatch(css, /\.filter-by-car-select \{[^}]*font-size: 12px/);
  assert.match(css, /word-break: normal;\s*overflow-wrap: break-word;/);
});
