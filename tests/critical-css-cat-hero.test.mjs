import { test } from "node:test";
import assert from "node:assert/strict";
import { CRITICAL_CSS } from "../storecraft-store/lib/criticalCss.js";

test("critical CSS reserves the category banner's space (CLS)", () => {
  // Fixed height on both sizes: nothing inside the banner can push the products down.
  assert.match(CRITICAL_CSS, /\.cat-hero\{[^}]*height:clamp\(/);
  assert.match(CRITICAL_CSS, /@media \(max-width:767px\)\{\.cat-hero\{height:112px/);
  assert.match(CRITICAL_CSS, /\.cat-hero__car\{[^}]*position:absolute[^}]*width:\d+%;height:\d+%/);
  assert.match(CRITICAL_CSS, /\.cat-hero__plate\{[^}]*position:absolute/);
  assert.match(CRITICAL_CSS, /contain:layout style/);
});
