/**
 * Abandoned cart: capture the shopper's WhatsApp number reliably + usable admin view.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as storePhone from "../storecraft-store/lib/pkPhone.js";
import * as adminPhone from "../storecraft-admin/lib/pkPhone.js";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("Urdu / Arabic keyboard digits are saved (store + admin)", () => {
  for (const m of [storePhone, adminPhone]) {
    assert.equal(m.phoneForStorage("٠٣٢٨٤٠١٠٠٠٧").phone, "03284010007"); // Arabic-Indic
    assert.equal(m.phoneForStorage("۰۳۲۸ ۴۰۱۰۰۰۷").phone, "03284010007"); // Urdu (Extended)
    assert.equal(m.phoneForStorage("۰۳۲۸ ۴۰۱۰۰۰۷").phoneValid, true);
    assert.equal(m.normalizeWhatsAppPhone("۰۳۲۸۴۰۱۰۰۰۷").waDigits, "923284010007");
    // Normal inputs unchanged.
    assert.equal(m.phoneForStorage("0328-4010007").phone, "03284010007");
    assert.equal(m.phoneForStorage("+92 328 4010007").phone, "03284010007");
  }
});

test("checkout asks for the WhatsApp number first (before name)", () => {
  const v = read("storecraft-store/components/store/CheckoutView.jsx");
  const wa = v.indexOf("WhatsApp number <span");
  const name = v.indexOf("Name <span");
  assert.ok(wa > 0 && name > 0 && wa < name, "WhatsApp number must come before Name");
  assert.doesNotMatch(v, /autoFocus=/);
});

test("cart sync: checkout stage only moves forward (background cart sync can't hide checkout)", () => {
  const r = read("storecraft-store/app/api/cart/sync/route.js");
  assert.match(r, /if \(items\.length === 0 \|\| next >= prev\) doc\.checkoutStage = checkoutStage;/);
});

test("admin abandoned carts: settings behind a button, responsive cards, friendly stages", () => {
  const page = read("storecraft-admin/components/abandoned-carts/AbandonedCartsPage.jsx");
  assert.match(page, /const \[showSettings, setShowSettings\] = useState\(false\);/);
  assert.match(page, /\{showSettings \? \(/);
  assert.match(page, /<ul className="space-y-2\.5">/);
  assert.doesNotMatch(page, /<table/);
  assert.match(page, /checkout_details: \{ label: "At checkout"/);
  assert.match(page, /No phone yet — left before entering it/);
  const modal = read("storecraft-admin/components/abandoned-carts/AbandonedCartDetailModal.jsx");
  assert.ok(modal.indexOf("Cart items (") < modal.indexOf("Session timeline"), "items before timeline");
  assert.match(modal, /Technical details \(session, recover link, device\)/);
  assert.match(read("storecraft-admin/components/layout/Sidebar.jsx"), /h-\[100dvh\]/);
});
