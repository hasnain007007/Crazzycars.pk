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
 * Search results (`q=` / `search=`) are blocked since 19 Dec 2026: Google kept
 * crawling the literal `/shop?q={search_term_string}` template and `/blogs?search=…`
 * and reporting them as Soft 404. The pages stay noindex,follow for anyone who
 * reaches them. The WebSite SearchAction still works (it is read, not crawled).
 */
export const ROBOTS_FILTER_QUERY_DISALLOWS = [
  "/*?q=",
  "/*&q=",
  "/*?search=",
  "/*&search=",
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
/**
 * AI and Bing crawlers named on purpose (19 Dec 2026): same rules as `*`, in ONE
 * group with several User-agent lines, so the intent "AI assistants may read the
 * store" survives any future change to `*`. A crawler obeys only the most specific
 * group naming it, so this group repeats every Disallow.
 */
export const ROBOTS_NAMED_AI_AGENTS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "PerplexityBot",
  "Google-Extended",
  "Bingbot",
];

export function buildIndexableRobots(siteUrl) {
  const disallow = buildRobotsDisallowList();
  return {
    rules: [
      { userAgent: "*", allow: [...ROBOTS_ALLOW], disallow },
      { userAgent: [...ROBOTS_NAMED_AI_AGENTS], allow: [...ROBOTS_ALLOW], disallow: [...disallow] },
    ],
    sitemap: `${String(siteUrl || "").replace(/\/+$/, "")}/sitemap.xml`,
  };
}
