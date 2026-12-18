import test from "node:test";
import assert from "node:assert/strict";
import { summarizeInsights, cleanCity, provinceOf, MIN_CITY_ORDERS } from "../storecraft-store/lib/insights/summarize.js";

const mk = (city, pm, total, keys, iso = "2026-06-03T07:30:00Z") => ({ createdAt: iso, city, paymentMethod: pm, total, productKeys: keys });

test("insights: city names are tidied and mapped to provinces", () => {
  assert.equal(cleanCity("  Lahore Cantt "), "lahore");
  assert.equal(cleanCity("ISB"), "islamabad");
  assert.equal(provinceOf("Karachi"), "Sindh");
  assert.equal(provinceOf("Islamabad"), "Islamabad Capital Territory");
  assert.equal(provinceOf("Nowhere"), "");
});

test("insights: small cities are folded into 'other', shares and samples are shown", () => {
  const info = new Map([
    ["a", { car: "Toyota Corolla", type: "Splitters" }],
    ["b", { car: "", type: "LED lights" }],
  ]);
  const orders = [
    ...Array.from({ length: MIN_CITY_ORDERS }, () => mk("Lahore", "cod", 3000, ["a"])),
    mk("Tiny Town", "jazzcash", 5000, ["b"]),
  ];
  const s = summarizeInsights(orders, info, { from: "2026-01-01", to: "2026-12-31" });
  assert.equal(s.sampleSize, 6);
  assert.deepEqual(s.topCities.rows.map((r) => r.label), ["Lahore"]);
  assert.equal(s.topCities.other, 1);
  assert.equal(s.topCars.sample, 5);
  assert.equal(s.topCars.rows[0].share, 100);
  assert.equal(s.cod.count, 5);
  assert.equal(s.orderValue.band.lo, 3000);
  // 07:30 UTC = 12:30 Pakistan time.
  assert.equal(s.busiestHours.rows[0].label, "12:00–12:59");
  assert.equal(s.busiestDays.rows[0].label, "Wednesday");
  // Nothing personal can appear in the output.
  assert.doesNotMatch(JSON.stringify(s), /phone|email|address|name"/i);
});
