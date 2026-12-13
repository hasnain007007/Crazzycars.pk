import assert from "node:assert/strict";
import { describe, it } from "node:test";

await import("./admin-alias-loader.mjs");
const { buildAdminProductSearchFilter } = await import("../storecraft-admin/lib/adminProductSearch.js");

describe("buildAdminProductSearchFilter", () => {
  it("returns null for empty search", () => {
    assert.equal(buildAdminProductSearchFilter(""), null);
    assert.equal(buildAdminProductSearchFilter("   "), null);
  });

  it("matches pasted titles with hyphen instead of en-dash via token AND", () => {
    const filter = buildAdminProductSearchFilter(
      "Car RGB Atmosphere Light - Interior Footwell LED Lights 4 PCS"
    );
    assert.ok(filter?.$or?.length);
    const tokenAnd = filter.$or.find(
      (clause) =>
        clause.$and?.length >= 4 &&
        clause.$and.every((c) => c.name instanceof RegExp)
    );
    assert.ok(tokenAnd, "expected name token AND clause");
    const name = "Car RGB Atmosphere Light – Interior Footwell LED Lights 4 PCS";
    assert.ok(tokenAnd.$and.every((c) => c.name.test(name)));
  });

  it("matches en-dash paste missing spaces via flexible name regex", () => {
    const filter = buildAdminProductSearchFilter(
      "Car RGB Atmosphere Light– Interior Footwell LED Lights 4 PCS"
    );
    const flex = filter.$or.find((c) => c.name instanceof RegExp && String(c.name).includes("[\\s"));
    assert.ok(flex);
    const name = "Car RGB Atmosphere Light – Interior Footwell LED Lights 4 PCS";
    assert.ok(flex.name.test(name));
  });

  it("keeps short single-term search as substring", () => {
    const filter = buildAdminProductSearchFilter("corolla");
    assert.ok(filter.$or.some((c) => c.name?.test?.("Toyota Corolla Lip")));
  });
});
