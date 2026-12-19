import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { addPageToWhatsappLink, whatsappPageMessage } from "../storecraft-store/lib/whatsappPageMessage.js";

const message = "Hi! I have a question.";

test("WhatsApp message names the product page and links to it, without ad tags", () => {
  const text = whatsappPageMessage({
    message,
    heading: " Brembo Style  Brake Caliper Covers ",
    url: "https://crazzycars.pk/brembo-covers?fbclid=abc&utm_source=fb#reviews",
  });
  assert.equal(text, "Hi! I have a question.\n\nI am on this page:\n*Brembo Style Brake Caliper Covers*\nhttps://crazzycars.pk/brembo-covers");
});

test("home page and search are clear; search words stay in the link", () => {
  assert.match(whatsappPageMessage({ message, heading: "x", url: "https://crazzycars.pk/?gclid=1" }), /\*Home page\*\nhttps:\/\/crazzycars\.pk$/);
  assert.match(whatsappPageMessage({ message, heading: "Search", url: "https://crazzycars.pk/search?q=brake%20cover&page=2" }), /\/search\?q=brake%20cover$/);
});

test("a customer's own pages are named but never linked", () => {
  for (const path of ["/account/orders/65f", "/review/65f?t=secret", "/order-confirmation?token=secret", "/checkout"]) {
    const text = whatsappPageMessage({ message, title: "Checkout | CrazzyCars.pk", url: `https://crazzycars.pk${path}` });
    assert.match(text, /\*Checkout\*$/);
    assert.doesNotMatch(text, /https?:|secret|65f/);
  }
});

test("contact page adds the last product; other pages and first-time visitors do not", () => {
  const lastProduct = { slug: "brembo-covers", name: "Brembo Covers" };
  const contact = { message, heading: "Contact", url: "https://crazzycars.pk/contact" };
  assert.match(
    whatsappPageMessage({ ...contact, lastProduct }),
    /\/contact\n\nLast product I looked at:\n\*Brembo Covers\*\nhttps:\/\/crazzycars\.pk\/brembo-covers$/
  );
  assert.match(whatsappPageMessage(contact), /\/contact$/);
  assert.doesNotMatch(whatsappPageMessage({ ...contact, lastProduct, url: "https://crazzycars.pk/faq" }), /Last product/);
});

test("track order page adds the number the customer typed, and nothing when the box is empty", () => {
  const track = { message, heading: "Track your order", url: "https://crazzycars.pk/track-order?tracking=ORD-2026-00577" };
  assert.match(
    whatsappPageMessage({ ...track, orderNumber: " ORD-2026-00577 " }),
    /\/track-order\n\nMy order or tracking number: ORD-2026-00577$/
  );
  assert.match(whatsappPageMessage({ ...track, orderNumber: " " }), /\/track-order$/);
  assert.doesNotMatch(whatsappPageMessage({ ...track, orderNumber: "1", url: "https://crazzycars.pk/faq" }), /tracking number/);
  const view = readFileSync(new URL("../storecraft-store/components/store/OrderTrackingView.jsx", import.meta.url), "utf8");
  assert.match(view, /className="cc-track__input"/, "the message reads the number from this box");
});

test("emoji are left out because WhatsApp's link breaks them", () => {
  assert.doesNotMatch(whatsappPageMessage({ message: "Hi 👋", heading: "LED 🔥 Lights", url: "https://crazzycars.pk/led" }), /👋|🔥/u);
});

test("pressing a WhatsApp link adds the page; other social links stay as they are", () => {
  globalThis.document = { querySelector: () => ({ textContent: "Brembo Covers" }), title: "" };
  globalThis.window = { location: { href: "https://crazzycars.pk/brembo-covers" } };
  try {
    const press = (href) => {
      const currentTarget = { href };
      addPageToWhatsappLink({ currentTarget }, message);
      addPageToWhatsappLink({ currentTarget }, message); // pointerdown, then click
      return currentTarget.href;
    };
    const url = new URL(press("https://wa.me/923284010007"));
    assert.equal(url.pathname, "/923284010007");
    assert.equal(url.searchParams.get("text"), "Hi! I have a question.\n\nI am on this page:\n*Brembo Covers*\nhttps://crazzycars.pk/brembo-covers");
    for (const other of ["https://www.facebook.com/x", "https://whatsapp.com/channel/abc"]) assert.equal(press(other), other);
  } finally {
    delete globalThis.document;
    delete globalThis.window;
  }
});
