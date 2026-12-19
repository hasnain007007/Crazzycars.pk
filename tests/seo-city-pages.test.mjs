import { STORE_POLICY } from "../storecraft-store/config/store-policy.js";
import test from "node:test";
import assert from "node:assert/strict";
import { roundedDownLabel, cleanCourierName, cityIsIndexable, CITY_MIN_DELIVERED_90D } from "../storecraft-store/lib/cityStats.js";
import { cityRuleFaqs } from "../storecraft-store/lib/cityRuleFaqs.js";

test("order counts are rounded down to the ten", () => {
  assert.equal(roundedDownLabel(47), "40+");
  assert.equal(roundedDownLabel(10), "10+");
  assert.equal(roundedDownLabel(26), "20+");
});

test("courier names are cleaned", () => {
  assert.equal(cleanCourierName("Run Courier (Leopard2)"), "Run Courier");
  assert.equal(cleanCourierName("Postex"), "PostEx");
  assert.equal(cleanCourierName("Other"), "");
});

test("city page is indexable only with 10+ delivered orders in 90 days", () => {
  assert.equal(CITY_MIN_DELIVERED_90D, 10);
  assert.equal(cityIsIndexable({ deliveredCount90: 9 }), false);
  assert.equal(cityIsIndexable({ deliveredCount90: 10 }), true);
  assert.equal(cityIsIndexable(null), true);
  // The shop's own city stays open whatever the count; others do not.
  assert.equal(cityIsIndexable({ deliveredCount90: 0 }, "Gujranwala"), true);
  assert.equal(cityIsIndexable({ deliveredCount90: 9 }, "Multan"), false);
});

test("four rule-based city FAQs from shipping, COD and returns rules", () => {
  const faqs = cityRuleFaqs({ name: "Karachi", slug: "karachi", deliveryDays: "Typically 3–5 business days to Karachi." });
  assert.equal(faqs.length, 4);
  assert.match(faqs[0].answer, new RegExp(`Rs ${STORE_POLICY.shipping.standardFeePKR}\\b`));
  assert.match(faqs[1].answer, /Rs 300.*Rs 600.*Rs 1,000/);
  assert.match(faqs[3].answer, /7 days/);
  const lahore = cityRuleFaqs({ name: "Lahore", slug: "lahore", deliveryDays: "x" });
  assert.match(lahore[2].answer, /2–3 working days/);
});
