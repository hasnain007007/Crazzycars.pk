/** Pages that belong to one customer: we say which page it is, but never put its link in a message. */
const PRIVATE_PAGE = /^\/(account|checkout|order-confirmation|review)(\/|$)/;

/**
 * The shop's WhatsApp text plus the page the customer is on, so the team knows what they are asking about.
 * Only the search words stay in the link; ad tags and tokens are dropped.
 */
export function whatsappPageMessage({ message, heading, title, url }) {
  const { origin, pathname, searchParams } = new URL(url);
  const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();
  const name =
    pathname === "/" ? "Home page" : clean(heading) || clean(title).replace(/\s*\|\s*CrazzyCars(\.pk)?$/i, "");
  const q = clean(searchParams.get("q"));
  const link = PRIVATE_PAGE.test(pathname)
    ? ""
    : `${origin}${pathname === "/" ? "" : pathname}${q ? `?q=${encodeURIComponent(q)}` : ""}`;
  const page = ["I am on this page:", name && `*${name.replace(/\*/g, "")}*`, link].filter(Boolean).join("\n");
  // WhatsApp's short link turns emoji into broken symbols, so they are left out.
  return [clean(message), page].filter(Boolean).join("\n\n").replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "");
}
