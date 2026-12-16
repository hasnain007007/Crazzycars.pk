import { test } from "node:test";
import assert from "node:assert/strict";
import { detectTitleModelConflict } from "../storecraft-store/lib/fitment/modelConflict.js";
import { buildProductKeywordFaqs } from "../storecraft-store/lib/seo/keywordStrategyFaqs.js";

const hit = (make, model, name) => detectTitleModelConflict({ name }, { make, model }).conflict;

test("hyphenated Honda models keep their own products, other cars' products stay out", () => {
  for (const model of ["BR-V", "BRV", "br v"])
    for (const name of ["Honda BR-V 2017-2026 TPE Floor Mats", "Honda BRV Premium Metal Key Cover"]) assert.equal(hit("Honda", model, name), false, `${model}: ${name}`);
  assert.equal(hit("Honda", "BR-V", "Honda Civic X Trunk Spoiler"), true);
  assert.equal(hit("Honda", "BR-V", "Honda City 2022 Batman Mirror Covers"), true);
  assert.equal(hit("Honda", "Civic", "Honda BR-V 2017-2026 TPE Floor Mats"), true);
  assert.equal(hit("Honda", "HR-V", "Honda Vezel 2013-2018 PVC Trunk Mat"), false);
  assert.equal(hit("Suzuki", "Swift", "Suzuki Alto Dashboard Mat"), true);
  assert.equal(hit("Suzuki", "Wagon R", "Suzuki Wagon R Floor Mats"), false);
  assert.equal(hit("Toyota", "Hilux Revo", "Toyota Hilux Revo 2016-2021 TPE Floor Mats"), false);
});

test("a product answer gives the price the customer pays, and never Rs. 0", () => {
  const answer = (p) => buildProductKeywordFaqs({ articleNo: "CC-UNI-EXT-BCC-RD", name: "Brembo Style Brake Caliper Covers", ...p }).find((q) => q.question === "What is the current price?").answer;
  assert.match(answer({ pricing: { regularPrice: 1999, salePrice: 1299 } }), /\(Rs\. 1,299\)/);
  assert.match(answer({ price: 1299, regularPrice: 1999, salePrice: 1299 }), /\(Rs\. 1,299\)/);
  assert.match(answer({ price: 1999, regularPrice: 1999, salePrice: 1299 }), /\(Rs\. 1,999\)/); // sale has ended
  assert.doesNotMatch(answer({}), /Rs\./);
});
