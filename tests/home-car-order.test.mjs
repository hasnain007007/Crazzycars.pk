import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compareHomeMakes, orderHomeCars } from "../storecraft-store/lib/homeCarOrder.js";

const car = (slug, yearFrom) => ({ slug, yearFrom });

test("homepage cars: Corollas, Civics, Honda Citys (newest first), then the rest as they were", () => {
  const list = [
    car("jaecoo-j5-hev-premium-2026", 2026), car("toyota-corolla-e140-2009-2014", 2009), car("honda-city-classic-2009-2020", 2009),
    car("toyota-corolla-cross-2020-present", 2020), car("honda-civic-reborn-2006-2012", 2006), car("toyota-corolla-e170-2014-2026", 2014),
    car("suzuki-alto-2020-present", 2020), car("honda-city-2021-present", 2021), car("honda-civic-x-2016-2021", 2016), car("audi-a4-2008-present", 2008),
  ];
  const before = JSON.stringify(list);
  assert.deepEqual(orderHomeCars(list).map((c) => c.slug), [
    "toyota-corolla-e170-2014-2026", "toyota-corolla-e140-2009-2014",
    "honda-civic-x-2016-2021", "honda-civic-reborn-2006-2012",
    "honda-city-2021-present", "honda-city-classic-2009-2020",
    "jaecoo-j5-hev-premium-2026", "toyota-corolla-cross-2020-present", "suzuki-alto-2020-present", "audi-a4-2008-present",
  ]);
  assert.equal(JSON.stringify(list), before, "does not change the list it was given");
  assert.deepEqual(orderHomeCars(null), []);
  assert.deepEqual(["Audi", "Honda", "KIA", "Toyota"].sort(compareHomeMakes), ["Toyota", "Honda", "Audi", "KIA"]);
});

test("every list the homepage car section shows goes through the order", () => {
  const src = readFileSync(new URL("../storecraft-store/components/home/ShopByVehicle.jsx", import.meta.url), "utf8");
  assert.equal((src.match(/orderHomeCars\(mapCatalogToItems\(/g) || []).length, 3);
  assert.equal((src.match(/mapCatalogToItems\(/g) || []).length, 4);
});
