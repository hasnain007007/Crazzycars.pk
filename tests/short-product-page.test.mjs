import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { addRecent } from "../storecraft-store/lib/recentItems.js";
import { shouldClose } from "../storecraft-store/components/store/swipeClose.js";
import { whatsappOrderUrl } from "../storecraft-store/lib/whatsappOrder.js";

const pdp = readFileSync(new URL("../storecraft-store/components/store/ProductDetailMedico.jsx", import.meta.url), "utf8");

test("product page starts with every section closed and keeps all its content", () => {
  assert.match(pdp, /\[openSection, setOpenSection\] = useState\(null\)/);
  for (const part of ["<VehicleCompatibilitySection", "<ProductSpecificsPanel", "<SharedShopFacts", "product-trust-grid", "<ProductReviews"]) {
    assert.equal(pdp.split(part).length - 1, 1, part);
  }
  assert.ok(pdp.indexOf("<FitLine") < pdp.indexOf('className="pdp-add-btn"'), "fit is told before the buy buttons");
});

test("WhatsApp order message carries product, options, quantity, price and link", () => {
  const url = whatsappOrderUrl({ name: "Trim & Set", slug: "trim-set", price: 3799, qty: 2, options: { Colour: "Black", Size: "" } });
  const text = new URL(url).searchParams.get("text");
  assert.ok(url.startsWith("https://wa.me/923284010007?text="));
  assert.match(text, /Trim & Set \(Colour: Black\)\nQuantity: 2\nPrice: Rs\.?\s?3,799 each\nhttps:\/\/crazzycars\.pk\/trim-set$/);
});

test("recent lists: newest first, no doubles, limited", () => {
  assert.deepEqual(addRecent(["a", "B", "c"], "b", { max: 3 }), ["b", "a", "c"]);
  assert.equal(addRecent([1, 2, 3], 4, { max: 3 }).length, 3);
  assert.deepEqual(addRecent(null, "x"), ["x"]);
});

test("a panel closes on a long swipe or a flick, not on a small slip", () => {
  assert.equal(shouldClose(140, 390, 0.1), true);
  assert.equal(shouldClose(50, 390, 0.9), true);
  assert.equal(shouldClose(30, 390, 0.9), false);
  assert.equal(shouldClose(80, 390, 0.2), false);
});
