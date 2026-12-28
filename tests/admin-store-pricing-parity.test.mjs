/**
 * Admin must work out the same product price as the shop.
 * Admin used an older copy that missed "sale with no schedule" and charged
 * the sale price on body kits; manual orders and invoices inherited that.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const admin = await import(path.join(root, "storecraft-admin/lib/storePricing.js"));
const store = await import(path.join(root, "storecraft-store/lib/storePricing.js"));

const day = 24 * 3600 * 1000;
const iso = (ms) => new Date(Date.now() + ms).toISOString();
const fixtures = [
  ["no sale", { name: "Seat cover", pricing: { regularPrice: 5000 } }, 5000],
  ["sale, schedule off (unlimited)", { name: "Floor mats", pricing: { regularPrice: 12000, salePrice: 6999 } }, 6999],
  ["sale, no schedule object", { name: "Mats", pricing: { regularPrice: 12000, salePrice: 6999, saleSchedule: null } }, 6999],
  ["sale, schedule running", { name: "Mats", pricing: { regularPrice: 3000, salePrice: 2500, saleSchedule: { enabled: true, startDate: iso(-day), endDate: iso(day) } } }, 2500],
  ["sale, not started", { name: "Mats", pricing: { regularPrice: 3000, salePrice: 2500, saleSchedule: { enabled: true, startDate: iso(day) } } }, 3000],
  ["sale, ended", { name: "Mats", pricing: { regularPrice: 3000, salePrice: 2500, saleSchedule: { enabled: true, endDate: iso(-day) } } }, 3000],
  ["sale, schedule on with no end", { name: "Mats", pricing: { regularPrice: 3000, salePrice: 2500, saleSchedule: { enabled: true, startDate: iso(-day) } } }, 2500],
  ["sale above regular is not a sale", { name: "Lamp", pricing: { regularPrice: 6499, salePrice: 8500 } }, 6499],
  ["sale price 0 means no sale", { name: "Lamp", pricing: { regularPrice: 6499, salePrice: 0 } }, 6499],
  ["body kit by name keeps full price", { name: "Civic X Type R Body Kit", pricing: { regularPrice: 85000, salePrice: 70000 } }, 85000],
  ["body kit by category keeps full price", { name: "Civic front lip set", categories: [{ slug: "body-kits" }], pricing: { regularPrice: 40000, salePrice: 35000 } }, 40000],
  ["underbody is not a body kit", { name: "Underbody neon light", pricing: { regularPrice: 4000, salePrice: 3500 } }, 3500],
  ["no pricing", { name: "Broken" }, 0],
];

for (const [label, product, expected] of fixtures) {
  test(`same price in admin and shop: ${label}`, () => {
    assert.equal(admin.effectiveUnitPrice(product), expected, "admin");
    assert.equal(store.effectiveUnitPrice(product), expected, "shop");
  });
}

test("admin and shop price code is the same code", () => {
  const body = (f) => {
    const s = readFileSync(path.join(root, f), "utf8");
    return s.slice(s.indexOf("export function isSaleCurrentlyActive")).trim();
  };
  assert.equal(body("storecraft-admin/lib/storePricing.js"), body("storecraft-store/lib/storePricing.js"));
});

test("admin manual orders, invoices and item pickers all use the shop's price rule", () => {
  for (const f of [
    "storecraft-admin/app/api/orders/route.js",
    "storecraft-admin/app/api/invoices/route.js",
    "storecraft-admin/app/api/invoices/[id]/route.js",
    "storecraft-admin/components/orders/OrderItemsEditor.jsx",
    "storecraft-admin/components/invoices/CreateInvoiceForm.jsx",
    "storecraft-admin/components/invoices/EditInvoiceForm.jsx",
  ]) {
    const s = readFileSync(path.join(root, f), "utf8");
    assert.match(s, /import \{ effectiveUnitPrice \} from "@\/lib\/storePricing";/, f);
    assert.doesNotMatch(s, /if \(Number\.isFinite\(sale\) && sale > 0\) return/, `${f} still has its own sale rule`);
  }
});
