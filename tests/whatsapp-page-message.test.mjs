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
  const view = readFileSync(new URL("../storecraft-store/components/store/OrderTrackingView.jsx", import.meta.url), "utf8");
  assert.match(view, /className="cc-track__input"/, "the message reads the number from this box");
});

test("a page about one order adds its number once, and never its private link", () => {
  const done = { heading: "Order Placed Successfully!", url: "https://crazzycars.pk/checkout/success?order_id=1&t=secret", orderNumber: "ORD-1" };
  const round = whatsappPageMessage({ ...done, message });
  assert.match(round, /\n\nMy order number: ORD-1$/);
  assert.doesNotMatch(round, /https?:|secret/);
  assert.equal(whatsappPageMessage({ ...done, message: "Question about my order ORD-1." }).split("ORD-1").length, 2);
  const read = (f) => readFileSync(new URL(`../storecraft-store/${f}`, import.meta.url), "utf8");
  for (const f of ["components/store/CheckoutSuccessView.jsx", "app/review/[orderId]/page.jsx"]) {
    assert.match(read(f), /data-wa-order=\{/, f);
  }
});

test("a text the customer has to finish goes last", () => {
  const text = whatsappPageMessage({ message: "My order number is: ", heading: "Founder", url: "https://crazzycars.pk/founder" });
  assert.match(text, /^I am on this page:[\s\S]*\n\nMy order number is:$/);
});

test("emoji are left out because WhatsApp's link breaks them", () => {
  assert.doesNotMatch(whatsappPageMessage({ message: "Hi 👋", heading: "LED 🔥 Lights", url: "https://crazzycars.pk/led" }), /👋|🔥/u);
});

test("pressing any WhatsApp link adds the page once and keeps the link's own text", () => {
  globalThis.document = { querySelector: (q) => (q === "h1" ? { textContent: "Brembo Covers" } : null), title: "" };
  globalThis.window = { location: { href: "https://crazzycars.pk/brembo-covers" } };
  const page = "\n\nI am on this page:\n*Brembo Covers*\nhttps://crazzycars.pk/brembo-covers";
  const textOf = (link) => new URL(link.href).searchParams.get("text");
  const press = (href) => {
    const link = { href };
    addPageToWhatsappLink(link, message);
    addPageToWhatsappLink(link, message); // pointerdown, then click
    return link;
  };
  try {
    assert.equal(textOf(press("https://wa.me/923284010007")), message + page);
    const paid = press(`https://wa.me/923284010007?text=${encodeURIComponent("I paid for order 1.\nAmount: Rs 300.")}`);
    assert.equal(textOf(paid), "I paid for order 1.\nAmount: Rs 300." + page);
    paid.href = "https://wa.me/923284010007?text=Order%202"; // the page redrew the link with new text
    addPageToWhatsappLink(paid, message);
    assert.equal(textOf(paid), "Order 2" + page);
    const alone = [
      "https://www.facebook.com/x",
      "https://whatsapp.com/channel/abc",
      "https://wa.me/923284010007?text=Fits%3F%20https%3A%2F%2Fcrazzycars.pk%2Ftrim",
    ];
    for (const href of alone) assert.equal(press(href).href, href);
  } finally {
    delete globalThis.document;
    delete globalThis.window;
  }
});
