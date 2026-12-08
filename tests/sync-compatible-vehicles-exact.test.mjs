import assert from "node:assert/strict";
import test from "node:test";
import { matchCompatibleVehicleIds } from "../storecraft-admin/lib/syncCompatibleVehicles.js";

test("does not over-link Corolla row to Corolla Axio", () => {
  const ids = matchCompatibleVehicleIds(
    [{ make: "Toyota", model: "Corolla", yearFrom: 2014, yearTo: 2022 }],
    [
      { _id: "a", make: "Toyota", model: "Corolla", yearFrom: 2014, yearTo: 2022 },
      { _id: "b", make: "Toyota", model: "Corolla Axio", yearFrom: 2014, yearTo: 2022 },
      { _id: "c", make: "Toyota", model: "Corolla Cross", yearFrom: 2020, yearTo: 2025 },
    ]
  );
  assert.deepEqual(
    ids.map(String),
    ["a"],
    "only exact Corolla generation should match"
  );
});

test("exact model still matches with year overlap", () => {
  const ids = matchCompatibleVehicleIds(
    [{ make: "Honda", model: "Civic", yearFrom: 2016, yearTo: 2021 }],
    [{ _id: "x", make: "Honda", model: "Civic", yearFrom: 2016, yearTo: 2021 }]
  );
  assert.deepEqual(ids.map(String), ["x"]);
});
