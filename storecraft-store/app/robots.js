import { headers } from "next/headers";
import { getSiteUrl, isIndexableEnvironment } from "@/lib/siteUrl";
import { buildIndexableRobots } from "@/lib/seo/robotsTxt";

/** Always evaluate at request time so Coolify runtime INDEXABLE env is honored. */
export const dynamic = "force-dynamic";

/** Canonical public host — never advertise leftover *.vercel.app preview URLs. */
const CANONICAL_SITE_URL = "https://crazzycars.pk";

function discoverySiteUrl(requestSiteUrl) {
  try {
    const host = new URL(requestSiteUrl).hostname.toLowerCase();
    if (host.endsWith(".vercel.app") || host.includes("storecraft-store-iota")) {
      return CANONICAL_SITE_URL;
    }
  } catch {
    /* fall through */
  }
  return requestSiteUrl || CANONICAL_SITE_URL;
}

export default async function robots() {
  const h = await headers();
  const siteUrl = discoverySiteUrl(getSiteUrl({ headers: h }));

  if (!isIndexableEnvironment({ headers: h })) {
    return {
      rules: [{ userAgent: "*", disallow: "/" }],
      // Even when noindex, point Sitemap at the canonical host (not vercel.app leftovers).
      sitemap: `${CANONICAL_SITE_URL}/sitemap.xml`,
    };
  }

  // One `*` group (named AI/search bots follow it); see buildIndexableRobots.
  return buildIndexableRobots(siteUrl);
}
