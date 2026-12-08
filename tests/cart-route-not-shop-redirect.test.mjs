import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const nextConfig = readFileSync(join(root, "storecraft-store/next.config.mjs"), "utf8");

test("next.config does not permanently redirect /cart to /shop", () => {
  // Block the Shopify leftover that hid the cart page (CX-001).
  assert.equal(/source:\s*["']\/cart["']/.test(nextConfig), false);
  assert.equal(/destination:\s*["']\/shop["'][\s\S]{0,80}source:\s*["']\/cart["']/.test(nextConfig), false);
});

test("cart page module still exists", () => {
  const page = readFileSync(join(root, "storecraft-store/app/cart/page.jsx"), "utf8");
  assert.match(page, /cart/i);
});
