import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../storecraft-admin/${p}`, import.meta.url), "utf8");

test("admin shell clips sideways overflow without becoming a scroll box (sticky bars work)", () => {
  const shell = read("components/layout/AdminShell.jsx");
  assert.doesNotMatch(shell, /overflow-x-hidden/);
  assert.match(shell, /<main className="[^"]*overflow-x-clip/);
});

test("product editor: one page scroll, full width, no inner scrolling sidebar", () => {
  const src = read("components/products/ProductEditor.jsx");
  const render = src.slice(src.indexOf("const saveButton ="));
  assert.doesNotMatch(render, /max-w-7xl/);
  assert.doesNotMatch(render, /max-h-\[calc\(100vh/);
  assert.doesNotMatch(render, /<aside[^>]*overflow-y-auto/);
  assert.match(render, /sticky top-14/);
  assert.match(render, /xl:grid-cols-\[minmax\(0,1fr\)_340px\]/);
});

test("product editor: each setting has one control, not two", () => {
  const files = [
    "components/products/ProductEditor.jsx",
    "components/products/TabOptions.jsx",
    "components/products/TabPricing.jsx",
    "components/products/TabBasicInfo.jsx",
    "components/products/VariationsSection.jsx",
  ].map(read).join("\n");
  const count = (re) => (files.match(re) || []).length;
  assert.equal(count(/featured: v\b|featured: e\.target\.checked/g), 1, "Best seller");
  assert.equal(count(/isDeal: v\b|isDeal: e\.target\.checked/g), 1, "Hot deal");
  assert.equal(count(/newArrival: v\b|newArrival: e\.target\.checked/g), 1, "New arrival");
  assert.equal(count(/id="articleNo"/g), 1, "Article No");
  assert.equal(count(/<CategoryPicker\b/g), 0, "categories live in the organisation card");
  assert.equal(count(/Default Variation Values/g), 0, "variant defaults duplicated price/weight/stock");
  assert.equal(count(/regularPrice: v\b/g), 1, "Price");
  const weightInputs = count(/weight: e\.target\.value/g);
  assert.equal(weightInputs, 1, "Weight");
});
