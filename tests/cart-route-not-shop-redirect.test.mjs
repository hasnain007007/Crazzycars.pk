import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const nextConfig = readFileSync(join(root, "storecraft-store/next.config.mjs"), "utf8");
const cartPage = readFileSync(join(root, "storecraft-store/app/cart/page.jsx"), "utf8");
const cartView = readFileSync(
  join(root, "storecraft-store/components/store/CartPageView.jsx"),
  "utf8"
);

test("next.config does not permanently redirect /cart to /shop", () => {
  assert.equal(/source:\s*["']\/cart["']/.test(nextConfig), false);
});

test("cart page does not permanentRedirect to /shop", () => {
  assert.equal(/permanentRedirect\s*\(\s*["']\/shop["']\s*\)/.test(cartPage), false);
  assert.match(cartPage, /CartPageView/);
});

test("CartPageView is a real cart UI with checkout link", () => {
  assert.match(cartView, /useCart/);
  assert.match(cartView, /\/checkout/);
  assert.equal(/permanentRedirect/.test(cartView), false);
});
