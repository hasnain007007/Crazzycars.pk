import assert from "node:assert/strict";
import test from "node:test";
import {
  canonicalFitmentType,
  customerFitmentLabel,
} from "../storecraft-store/lib/fitmentLabels.js";

test("canonicalFitmentType maps vehicle-specific to specific", () => {
  assert.equal(canonicalFitmentType("vehicle-specific"), "specific");
  assert.equal(canonicalFitmentType("semi-universal"), "semi-universal");
});

test("customerFitmentLabel uses Exact Fit / Compatible / Universal / Unverified", () => {
  assert.equal(customerFitmentLabel("specific"), "Exact Fit");
  assert.equal(customerFitmentLabel("vehicle-specific"), "Exact Fit");
  assert.equal(customerFitmentLabel("semi-universal"), "Compatible With Modification");
  assert.equal(customerFitmentLabel("universal"), "Universal Fit");
  assert.equal(customerFitmentLabel("unverified"), "Unverified");
});
