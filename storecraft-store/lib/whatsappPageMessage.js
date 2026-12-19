import { readViewed } from "./recentItems.js";

/** Pages that belong to one customer: we say which page it is, but never put its link in a message. */
const PRIVATE_PAGE = /^\/(account|checkout|order-confirmation|review)(\/|$)/;

/**
 * The shop's WhatsApp text plus the page the customer is on, so the team knows what they are asking about.
 * Only the search words stay in the link; ad tags and tokens are dropped.
 * The contact page says nothing about the question, so there the last product they opened is added.
 * On the track order page the number they typed is added.
 */
export function whatsappPageMessage({ message, heading, title, url, lastProduct, orderNumber }) {
  const { origin, pathname, searchParams } = new URL(url);
  const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();
  const name =
    pathname === "/" ? "Home page" : clean(heading) || clean(title).replace(/\s*\|\s*CrazzyCars(\.pk)?$/i, "");
  const q = clean(searchParams.get("q"));
  const link = PRIVATE_PAGE.test(pathname)
    ? ""
    : `${origin}${pathname === "/" ? "" : pathname}${q ? `?q=${encodeURIComponent(q)}` : ""}`;
  const page = ["I am on this page:", name && `*${name.replace(/\*/g, "")}*`, link].filter(Boolean).join("\n");
  const last =
    pathname === "/contact" && lastProduct?.slug && lastProduct?.name
      ? `Last product I looked at:\n*${clean(lastProduct.name).replace(/\*/g, "")}*\n${origin}/${lastProduct.slug}`
      : "";
  const number = pathname === "/track-order" ? clean(orderNumber).slice(0, 40) : "";
  const order = number && `My order or tracking number: ${number}`;
  // WhatsApp's short link turns emoji into broken symbols, so they are left out.
  return [clean(message), page, last, order].filter(Boolean).join("\n\n").replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "");
}

/**
 * Press handler for a WhatsApp link to the shop: writes the page the customer is on into its message.
 * It reads the page at the moment of the press, so it is right after moving between pages too.
 * Other links (Facebook, a WhatsApp channel) are left alone.
 */
export function addPageToWhatsappLink(event, message) {
  const link = event.currentTarget;
  const chat = String(link.href).match(/^https:\/\/wa\.me\/\d+/)?.[0];
  if (!chat) return;
  const text = whatsappPageMessage({
    message: message || "Hi! I have a question about car accessories from CrazzyCars.",
    heading: document.querySelector("h1")?.textContent,
    title: document.title,
    url: window.location.href,
    lastProduct: readViewed()[0],
    orderNumber: document.querySelector(".cc-track__input")?.value,
  });
  link.href = `${chat}?text=${encodeURIComponent(text)}`;
}
