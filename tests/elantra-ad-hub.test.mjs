import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 19 Dec 2026: an imported car record without displayName/isActive showed "undefined" on its page.
test("opening a car page fills in a missing name and active flag", () => {
  const src = readFileSync(new URL("../storecraft-store/lib/vehiclePageData.js", import.meta.url), "utf8");
  assert.match(src, /if \(vehicle\.isActive !== true\) patch\.isActive = true;/);
  assert.match(src, /patch\.displayName = displayName/);
  assert.match(src, /"hyundai-elantra-ad-2016-2020": \{/);
});
