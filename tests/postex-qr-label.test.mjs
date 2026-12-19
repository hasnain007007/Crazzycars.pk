import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

await import("./admin-alias-loader.mjs");
const { airbillFieldsFromOrder, buildStoreAirbillsPdf, usesQrLabel } = await import(
  "../storecraft-admin/lib/runcourierLabelPdf.js"
);
const require = createRequire(new URL("../storecraft-admin/package.json", import.meta.url));
const QRCode = require("qrcode");
const { PDFDocument } = require("pdf-lib");

const order = {
  orderNumber: "ORD-TEST-0001",
  shippingAddress: { name: "Test", phone: "03001234567", addressLine1: "House 9", city: "Lahore" },
  items: [{ name: "Steering Trim", quantity: 1 }],
};
const postex = airbillFieldsFromOrder({ ...order, courier: "Postex" }, { trackingNumber: "24595920000867" });
const leopards = airbillFieldsFromOrder(
  { ...order, courier: "Leopards", runCourierApi: "Leopard2" },
  { trackingNumber: "GW7001234567", runCourierApi: "Leopard2" }
);

test("PostEx parcels get the QR label; Run Courier carriers keep their barcode label", () => {
  assert.equal(usesQrLabel(postex), true);
  assert.equal(usesQrLabel(leopards), false);
  assert.equal(usesQrLabel({ ...postex, tracking: "" }), false);
});

test("a PostEx tracking number fits the smallest QR at the highest error correction", () => {
  assert.equal(QRCode.create("24595920000867", { errorCorrectionLevel: "H" }).modules.size, 21);
});

test("PostEx label asks no one for a barcode picture; A4 page with 3 labels unchanged", async () => {
  const asked = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    asked.push(String(url));
    return new Response("", { status: 404 });
  };
  try {
    const built = await buildStoreAirbillsPdf(Array.from({ length: 4 }, () => ({ fields: postex })));
    assert.ok(built.success);
    assert.ok(!asked.some((u) => /barcode/i.test(u)));
    const pdf = await PDFDocument.load(built.pdf);
    assert.equal(pdf.getPageCount(), 2);
    assert.deepEqual(pdf.getPage(0).getSize(), { width: 595.28, height: 841.89 });
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("the QR link on Run Courier labels fills in the number on the track order page", () => {
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
  const param = read("storecraft-admin/lib/runcourierLabelPdf.js").match(/track-order\?(\w+)=/)[1];
  assert.ok(read("storecraft-store/components/store/OrderTrackingView.jsx").includes(`searchParams.get("${param}")`), param);
});
