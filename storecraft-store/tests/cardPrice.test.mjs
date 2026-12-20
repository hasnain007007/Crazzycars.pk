import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { describe, it } from "node:test";

// The serializer uses the app's "@/..." imports; point them at this folder.
const root = new URL("../", import.meta.url);
registerHooks({
  resolve(specifier, context, next) {
    const path = specifier.startsWith("@/") ? new URL(specifier.slice(2), root).href : specifier;
    if (!path.startsWith("file:") && !path.startsWith(".")) return next(path, context);
    try {
      return next(path, context);
    } catch (err) {
      if (/\.\w+$/.test(path)) throw err;
      return next(`${path}.js`, context);
    }
  },
});
const { serializeStoreProductSummary } = await import("../lib/storeSerialize.js");

const sideSteps = {
  _id: "1",
  name: "Kia Sportage Diamond-Tread Side Steps",
  slug: "kia-sportage-ql-diamond-tread-side-steps",
  pricing: { regularPrice: 18999, salePrice: 16999 },
};

describe("card price equals the charged price", () => {
  it("shows the full price for products in the body kits category", () => {
    const card = serializeStoreProductSummary(
      { ...sideSteps, categories: [{ name: "Body Kits", slug: "body-kits-extensions" }] },
      { leanCard: true }
    );
    assert.deepEqual([card.price, card.salePrice, card.isOnSale], [18999, 0, false]);
  });

  it("keeps the sale price for other products", () => {
    const card = serializeStoreProductSummary(
      { ...sideSteps, categories: [{ name: "Exterior", slug: "exterior" }] },
      { leanCard: true }
    );
    assert.deepEqual([card.price, card.salePrice, card.isOnSale], [16999, 16999, true]);
  });
});
