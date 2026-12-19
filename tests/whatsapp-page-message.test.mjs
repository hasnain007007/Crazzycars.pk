import test from "node:test";
import assert from "node:assert/strict";
import { whatsappPageMessage } from "../storecraft-store/lib/whatsappPageMessage.js";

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

test("emoji are left out because WhatsApp's link breaks them", () => {
  assert.doesNotMatch(whatsappPageMessage({ message: "Hi 👋", heading: "LED 🔥 Lights", url: "https://crazzycars.pk/led" }), /👋|🔥/u);
});
