import { readViewed } from "./recentItems.js";

/** Pages that belong to one customer: we say which page it is, but never put its link in a message. */
const PRIVATE_PAGE = /^\/(account|checkout|order-confirmation|review)(\/|$)/;

/**
 * The shop's WhatsApp text plus the page the customer is on, so the team knows what they are asking about.
 * Only the search words stay in the link; ad tags and tokens are dropped.
 * The contact page says nothing about the question, so there the last product they opened is added.
 * On a page about one order its number is added, unless the message already has it.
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
  const first = String(message || "").trim();
  const number = clean(orderNumber).slice(0, 40);
  const label = pathname === "/track-order" ? "My order or tracking number" : "My order number";
  const order = number && !`${first} ${name}`.includes(number) ? `${label}: ${number}` : "";
  // "My order number is:" goes last, so the customer can simply type on.
  const parts = first.endsWith(":") ? [page, last, order, first] : [first, page, last, order];
  // WhatsApp's short link turns emoji into broken symbols, so they are left out.
  return parts.filter(Boolean).join("\n\n").replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "");
}

/** The text each link had before we added the page, so pressing it twice does not add the page twice. */
const pressed = new WeakMap();

/**
 * Writes the page the customer is on into a WhatsApp link to the shop, at the moment of the press.
 * The link keeps its own text ("I paid for order ..."); a link with no text gets the shop's message.
 * Left alone: other links (Facebook, a WhatsApp channel) and messages that already link to a page.
 */
export function addPageToWhatsappLink(link, shopMessage) {
  const chat = String(link?.href).match(/^https:\/\/wa\.me\/\d+/)?.[0];
  if (!chat) return;
  const before = pressed.get(link);
  const own = before?.href === link.href ? before.own : new URL(link.href).searchParams.get("text") || "";
  if (/crazzycars\.pk\//i.test(own)) return;
  const text = whatsappPageMessage({
    message: own || shopMessage || "Hi! I have a question about car accessories from CrazzyCars.",
    heading: document.querySelector("h1")?.textContent,
    title: document.title,
    url: window.location.href,
    lastProduct: readViewed()[0],
    // The track order box, or a page about one order that marks its number with data-wa-order.
    orderNumber:
      document.querySelector(".cc-track__input")?.value ||
      document.querySelector("[data-wa-order]")?.getAttribute("data-wa-order"),
  });
  link.href = `${chat}?text=${encodeURIComponent(text)}`;
  pressed.set(link, { href: link.href, own });
}
