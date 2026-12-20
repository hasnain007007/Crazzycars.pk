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
      if (/\.(m?js|json)$/.test(path)) throw err;
      return next(`${path}.js`, context);
    }
  },
});
const { serializeStoreProductDetail, serializeStoreProductSummary } = await import("../lib/storeSerialize.js");
const { productToMerchantItem } = await import("../lib/merchantFeed.js");
const { productToAiCatalogItem } = await import("../lib/aiCatalog.js");
const { priceOf } = await import("../lib/seo/categoryPriceExtent.js");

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

  it("gives Google, AI lists and page texts the same price", () => {
    const extra = {
      status: "active",
      inventory: { quantity: 5 },
      media: { images: [{ url: "/media/products/side-steps.webp", isMain: true }] },
    };
    for (const [slug, charged, sale] of [
      ["body-kits-extensions", 18999, 0],
      ["exterior", 16999, 16999],
    ]) {
      const p = { ...sideSteps, ...extra, categories: [{ name: slug, slug }] };
      const google = productToMerchantItem(p, { siteUrl: "https://crazzycars.pk" });
      assert.equal(google.price, "18999.00 PKR");
      assert.equal(google.sale_price, sale ? `${sale}.00 PKR` : "");
      assert.equal(productToAiCatalogItem(p, { siteUrl: "https://crazzycars.pk" }).price, charged);
      assert.equal(priceOf(p), charged);
      assert.equal(serializeStoreProductDetail(p).salePrice, sale);
    }
  });
});
