/** Private + thin / duplicate-prone surfaces. */
export const ROBOTS_PRIVATE_PATHS = [
  "/api/",
  "/account/",
  "/checkout/",
  "/cart/",
  "/admin/",
  "/wishlist",
  "/compare",
  "/search",
  "/track-order",
  "/order-confirmation",
];

/**
 * Listing facet query params — Google-supported wildcard Disallow patterns.
 * Pagination (`page=`) is intentionally allowed: page-only listings are indexable.
 * Does not block CSS/JS (path-based, not extension-based).
 */
/**
 * Facet query params (Google wildcard Disallow).
 * `q=` / `search=` are intentionally NOT blocked: WebSite SearchAction targets
 * `/shop?q={search_term_string}`, and listingMetadata already noindexes those URLs.
 */
export const ROBOTS_FILTER_QUERY_DISALLOWS = [
  "/*?*sort=",
  "/*?*view=",
  "/*?*per_page=",
  "/*?*show=",
  "/*?*brand=",
  "/*?*make=",
  "/*?*model=",
  "/*?*carmake=",
  "/*?*carmodel=",
  "/*?*caryear=",
  "/*?*year=",
  "/*?*min=",
  "/*?*max=",
  "/*?*pricefrom=",
  "/*?*priceto=",
  "/*?*minprice=",
  "/*?*maxprice=",
  "/*?*instock=",
  "/*?*outofstock=",
  "/*?*sale=",
  "/*?*deals=",
  "/*?*category=",
  "/*?*filter=",
];

export function buildRobotsDisallowList() {
  return [...ROBOTS_PRIVATE_PATHS, ...ROBOTS_FILTER_QUERY_DISALLOWS];
}

/** Paths every crawler (search + AI) may fetch, on top of "/". */
export const ROBOTS_ALLOW = ["/", "/llms.txt", "/ai.txt", "/feed/", "/ai/catalog", "/.well-known/"];

/**
 * Indexable robots.txt (SEO audit 10 Dec 2026): ONE `*` group. The site used to
 * repeat the same rules for 19 named bots (GPTBot, ClaudeBot, Googlebot, …),
 * 16.6 KB in all. Named bots with no group of their own follow `*`, so they keep
 * exactly the same access. Add a named group only when its rules DIFFER from `*`.
 * No `Host:` line (Yandex-only, ignored by Google).
 * @param {string} siteUrl canonical origin, e.g. https://crazzycars.pk
 */
export function buildIndexableRobots(siteUrl) {
  return {
    rules: [{ userAgent: "*", allow: [...ROBOTS_ALLOW], disallow: buildRobotsDisallowList() }],
    sitemap: `${String(siteUrl || "").replace(/\/+$/, "")}/sitemap.xml`,
  };
}
