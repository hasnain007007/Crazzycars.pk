import { test } from "node:test";
import assert from "node:assert/strict";

await import("./admin-alias-loader.mjs");
const {
  matchRunCourierCity,
  matchVendorCity,
  citySpellingKey,
  pickPreferredCoveringCourier,
  resolveBookingSelectApi,
  isRunCourierServiceRefusal,
  isPakistanDomesticCountry,
  isLeopardSelectApi,
  RUN_COURIER_DEFAULT_API,
  RUN_COURIER_SPECIAL_INSTRUCTION_MAX,
  buildRunCourierPayload,
} = await import("../storecraft-admin/lib/runcourier.js");

// Trimmed from the live Run Courier lists (21 Nov 2026).
const combined = ["Kallar Saidan", "Kallar saydian", "Kallar Saddiyian", "Kallar Kahar", "Kalar kahar",
  "Ahmed Pur", "Hamid pur", "Rawalpindi", "Kahuta", "Gujar Khan", "Lahore", "Gujranwala", "Gujranwala Cantt", "Sahiwal"];
const leopard = ["Rawalpindi", "Kahuta", "Gujar Khan", "Lahore", "Gujranwala", "Kalar kahar"];
const mnp = ["Kallar Saidan", "Rawalpindi", "Lahore"];
const tcs = ["Kallar Saddiyian", "Kallar saydian", "Lahore"];

test("Kallar Syedan spellings reach the courier's own spelling", () => {
  for (const typed of ["Kallar Syedan", "kallar syedan", "Kallar Sayedan", "Kalar Syedan"]) {
    assert.equal(matchVendorCity(typed, mnp), "Kallar Saidan", typed);
    assert.equal(matchVendorCity(typed, tcs), "Kallar saydian", typed);
    assert.equal(matchVendorCity(typed, leopard), "", `${typed} is not on the Leopard list`);
    assert.ok(/^Kallar (Saidan|saydian|Saddiyian)$/.test(matchRunCourierCity(typed, combined)));
  }
});

test("spelling match never jumps to a different town or first letter", () => {
  assert.equal(matchRunCourierCity("Hameed Pur", combined), "Hamid pur");
  assert.equal(citySpellingKey("Ahmed Pur"), citySpellingKey("Hamid pur")); // same skeleton…
  assert.notEqual(matchRunCourierCity("Hameed Pur", combined), "Ahmed Pur"); // …but first letter guards it
  assert.equal(matchRunCourierCity("Kallar Syedan", ["Kallar Kahar"]), "Kallar Syedan"); // no false hit
});

test("existing exact / alias / Cantt behaviour unchanged", () => {
  assert.equal(matchRunCourierCity("Lahore", combined), "Lahore");
  assert.equal(matchRunCourierCity("Gujranwala", combined), "Gujranwala");
  assert.equal(matchRunCourierCity("Gujranwala Cantt", combined), "Gujranwala"); // alias: Cantt origin is disabled
  assert.equal(matchRunCourierCity("Rawalpindi", leopard), "Rawalpindi");
  assert.equal(matchRunCourierCity("Unknown Town", combined), "Unknown Town");
  assert.equal(matchRunCourierCity("Kallar Syedan", combined), "Kallar Saidan"); // alias → M&P spelling
});

test("auto-fallback prefers Leopards then M&P then Trax for uncovered towns", () => {
  const withLeopard = pickPreferredCoveringCourier([
    { vendor: "13|0", title: "TCS", city: "Kallar saydian" },
    { vendor: "10|0", title: "M&P", city: "Kallar Saidan" },
    { vendor: "5|0", title: "Leopard2", city: "Lahore" },
    { vendor: "6|0", title: "Trax", city: "Kallar Syedan" },
  ]);
  assert.equal(withLeopard.title, "Leopard2");
  const withoutLeopard = pickPreferredCoveringCourier([
    { vendor: "13|0", title: "TCS", city: "Kallar saydian" },
    { vendor: "10|0", title: "M&P", city: "Kallar Saidan" },
    { vendor: "6|0", title: "Trax", city: "Kallar Syedan" },
  ]);
  assert.equal(withoutLeopard.title, "M&P");
  assert.equal(withoutLeopard.city, "Kallar Saidan");
  assert.equal(pickPreferredCoveringCourier([]), null);
});

test("default Select API is Leopard2; explicit Leopards picks are kept", () => {
  assert.equal(RUN_COURIER_DEFAULT_API, "Leopard2");
  assert.equal(resolveBookingSelectApi("", "Leopard2"), "Leopard2");
  assert.equal(resolveBookingSelectApi("Auto", "Leopard2"), "Leopard2");
  assert.equal(resolveBookingSelectApi("Leopard2", "Leopard2"), "Leopard2");
  assert.equal(resolveBookingSelectApi("RunCourier-leopard", ""), "Leopard2");
  assert.equal(isLeopardSelectApi("RunCourier-leopard"), true);
  // Soft-migrate only remaps Leopard when opted in — and default is already Leopard2.
  assert.equal(
    resolveBookingSelectApi("Leopard2", "Trax", { softMigrateLeopard: true }),
    "Leopard2"
  );
  assert.equal(resolveBookingSelectApi("TCS", "Leopard2"), "TCS");
  assert.equal(resolveBookingSelectApi("Trax", ""), "Trax");
});

test("special_instruction capped at 190 chars (Digi Leopard rule)", () => {
  assert.equal(RUN_COURIER_SPECIAL_INSTRUCTION_MAX, 190);
  const longItems = Array.from({ length: 8 }, (_, i) => ({
    quantity: 2,
    name: `Very Long Product Name Number ${i + 1} With Extra Words`,
  }));
  const built = buildRunCourierPayload(
    {
      orderNumber: "ORD-TEST-190",
      shippingAddress: { city: "Karachi", phone: "03001234567", name: "Test", street: "Addr" },
      items: longItems,
      pricing: { total: 5000 },
      paymentStatus: "pending",
      internalNotes: [{ note: "x".repeat(80) }, { note: "y".repeat(80) }],
    },
    { remarks: "Call customer before delivery. Do not leave parcel unattended." },
    {
      runCourierAddOrderNotesInRemarks: true,
      runCourierPrintItemDetails: true,
      runCourierDefaultApi: "Trax",
    },
    ["Karachi", "Gujranwala"]
  );
  assert.ok(built.special_instruction.length <= 190, built.special_instruction.length);
  assert.equal(built.special_instruction.length, 190);
});

test("service refusal + domestic country helpers", () => {
  assert.equal(
    isRunCourierServiceRefusal(
      "Booking failed: this courier does not service the selected destination city or service type."
    ),
    true
  );
  assert.equal(isPakistanDomesticCountry("Pakistan"), true);
  assert.equal(isPakistanDomesticCountry("Saudi Arabia"), false);
  assert.equal(isPakistanDomesticCountry(""), true);
});
