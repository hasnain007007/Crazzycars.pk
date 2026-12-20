import assert from "node:assert/strict";
import { describe, it } from "node:test";

await import("./alias-loader.mjs");
const { pickAddOns, addOnsTotal, addOnsKey } = await import("../storecraft-store/lib/addOnPricing.js");
const { priceLimit, inShownPriceRange } = await import("../storecraft-store/lib/priceSort.js");

const spoiler = {
  addOns: [
    { name: "Spoiler paint", price: 1500 },
    { name: "Wrap", price: 1000 },
  ],
};

describe("add-ons", () => {
  it("charges only add-ons the product offers, at the product's own price", () => {
    const picked = pickAddOns(spoiler, [{ name: "wrap", price: 1 }, { name: "Gold plating", price: 0 }, "Wrap"]);
    assert.deepEqual(picked, [{ name: "Wrap", price: 1000 }]);
    assert.equal(addOnsTotal(picked), 1000);
  });
  it("nothing ticked or nothing offered means no extra charge", () => {
    assert.deepEqual(pickAddOns(spoiler, undefined), []);
    assert.deepEqual(pickAddOns({}, [{ name: "Wrap" }]), []);
    assert.equal(addOnsTotal([]), 0);
  });
  it("the same choice in any order is the same cart line", () => {
    assert.equal(addOnsKey([{ name: "Wrap" }, { name: "Spoiler paint" }]), addOnsKey(["spoiler paint", "WRAP"]));
    assert.equal(addOnsKey(undefined), "");
  });
});

describe("price filter by the price customers pay", () => {
  const onSale = { name: "Cover", pricing: { regularPrice: 2000, salePrice: 1500 } };
  const saleOver = {
    name: "Mat",
    pricing: { regularPrice: 2000, salePrice: 1500, saleSchedule: { enabled: true, endDate: "2020-01-01" } },
  };
  const bodyKit = { name: "Kit", categories: [{ slug: "body-kits", name: "Body Kits" }], pricing: { regularPrice: 2000, salePrice: 1500 } };
  it("uses the sale price while the sale is on", () => {
    assert.equal(inShownPriceRange(onSale, null, 1600), true);
    assert.equal(inShownPriceRange(onSale, 1600, null), false);
  });
  it("uses the full price when the sale has ended, and for body kits", () => {
    assert.equal(inShownPriceRange(saleOver, null, 1600), false);
    assert.equal(inShownPriceRange(bodyKit, null, 1600), false);
    assert.equal(inShownPriceRange(bodyKit, 2000, 2000), true);
  });
  it("reads limits safely", () => {
    assert.equal(priceLimit("1500"), 1500);
    assert.equal(priceLimit(""), null);
    assert.equal(priceLimit("abc"), null);
    assert.equal(priceLimit("-5"), null);
    assert.equal(priceLimit("0"), 0);
  });
});

describe("category coupons", async () => {
  const { productCategoryIds, computeCouponDiscount } = await import("../storecraft-store/lib/couponCompute.js");
  const coupon = { code: "KITS10", status: "active", appliesTo: "categories", categoryIds: ["c1"], discountType: "percentage", discountValue: 10 };
  it("reads category ids whether or not categories were looked up", () => {
    assert.deepEqual(productCategoryIds({ categories: [{ _id: "c1", slug: "spoilers" }, "c2"] }), ["c1", "c2"]);
    assert.deepEqual(productCategoryIds({}), []);
  });
  it("a looked-up product in the coupon's category gets the discount", () => {
    const ids = productCategoryIds({ categories: [{ _id: "c1", slug: "spoilers" }] });
    assert.equal(computeCouponDiscount(coupon, 5000, ids).discount, 500);
    assert.equal(computeCouponDiscount(coupon, 5000, productCategoryIds({ categories: [{ _id: "c9" }] })).valid, false);
  });
});

describe("app policy pages", async () => {
  const { policyPageForApp } = await import("../storecraft-store/lib/mobile/policyPages.js");
  const { getReturnsPage, getShippingPolicySections, SHIPPING_POLICY_INTRO } = await import("../storecraft-store/lib/storePolicyCopy.js");
  const text = (html) => html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/\s+/g, " ");
  it("returns page has the website's exact text", () => {
    const page = policyPageForApp("returns-policy");
    const site = getReturnsPage();
    assert.equal(page.title, "Returns & Refunds Policy");
    assert.ok(text(page.content).includes(site.intro.replace(/\s+/g, " ")));
    for (const s of site.sections) assert.ok(page.content.includes(`<h2>${s.heading.replace(/&/g, "&amp;")}</h2>`), s.heading);
  });
  it("delivery page has the website's exact text", () => {
    const page = policyPageForApp("shipping-policy");
    assert.ok(text(page.content).includes(SHIPPING_POLICY_INTRO.replace(/\s+/g, " ")));
    assert.equal((page.content.match(/<h2>/g) || []).length, getShippingPolicySections().filter((s) => s.heading).length);
  });
  it("delivery intro names every booking advance amount, not only the lowest", () => {
    for (const amount of ["Rs. 300", "Rs. 600", "Rs. 1,000"]) assert.ok(SHIPPING_POLICY_INTRO.includes(amount), amount);
    assert.doesNotMatch(SHIPPING_POLICY_INTRO, /needs a Rs\. 300 booking/);
  });
  it("other pages still come from the saved pages", () => {
    assert.equal(policyPageForApp("privacy-policy"), null);
    assert.equal(policyPageForApp(""), null);
  });
});
