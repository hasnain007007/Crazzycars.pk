import { NextResponse } from "next/server";
import { jwtVerify } from "jose";
import {
  STORE_JWT_COOKIE_NAME,
  STORE_JWT_COOKIE_NAME_LEGACY,
} from "@/lib/constants";
import {
  classifyAiTraffic,
  shouldSkipAiVisitPath,
  shouldSkipAiVisitRequest,
} from "@/lib/aiAgentTraffic";
import { applyAiAttributionCookies } from "@/lib/aiAttribution";
import { applyOrderAttributionCookies } from "@/lib/orderAttribution";
import { AI_INGEST_INTERNAL_TOKEN } from "@/lib/aiIngestInternal";
import {
  PAID_TRAFFIC_COOKIE,
  PAID_TRAFFIC_MAX_AGE,
  detectPaidSocialSource,
} from "@/lib/paidTraffic";
import { buildFbcFromFbclid } from "@/lib/metaClickIds";
import { resolveProductRedirectPath, resolveFlatProductFallback } from "@/lib/productFallbackRedirects.mjs";
import { resolveDeletedPath } from "@/lib/deletedUrlRedirects.mjs";
import { resolveOldBlogNewsPath } from "@/lib/oldBlogNewsRedirects.mjs";
import { resolveCollectionRedirect } from "@/lib/collectionRedirectMap.mjs";
import { isGoneNonCarCategoryPath } from "@/lib/goneCategoryPaths.mjs";
import {
  isGoneAtomFeedPath,
  isListingPathEligibleForPageOneStrip,
} from "@/lib/listingPageOneRedirect.mjs";
import { STRIP_QUERY_KEYS } from "@/lib/stripQueryKeys.mjs";
import { resolveTier3RedirectPath } from "@/lib/seo/tier3Redirects.mjs";
import { resolveAdminRedirect } from "@/lib/adminRedirects.mjs";

function redirectPath(request, pathname, status = 308) {
  // Prefer `new URL` over NextURL.clone() so Location never inherits stale search.
  const dest = new URL(pathname, request.nextUrl.origin);
  const kept = new URLSearchParams();
  for (const [key, value] of request.nextUrl.searchParams.entries()) {
    const lower = String(key).toLowerCase();
    // Keep ?page=N — pagination is self-canonical; only page=1 is cleaned in metadata.
    if (STRIP_QUERY_KEYS.has(lower) || lower.startsWith("utm_")) continue;
    kept.append(key, value);
  }
  const qs = kept.toString();
  if (qs) dest.search = qs;
  return NextResponse.redirect(dest, status);
}

/**
 * - Fix Shopify-era / Google-indexed URLs (collections, case, cart, search).
 * - Log AI crawler / AI-referrer traffic (non-blocking).
 * - Tag first-touch AI-referrer attribution cookies (14-day window).
 * - Protect storefront account pages (login/register excluded via path checks).
 */
function paidSourceFromRequest(request) {
  return detectPaidSocialSource({
    searchParams: request.nextUrl.searchParams,
    referer: request.headers.get("referer") || "",
    cookieValue: request.cookies.get(PAID_TRAFFIC_COOKIE)?.value || "",
  });
}

function setPaidTrafficCookie(request, response, source) {
  if (!source) return;
  response.cookies.set(PAID_TRAFFIC_COOKIE, source, {
    path: "/",
    maxAge: PAID_TRAFFIC_MAX_AGE,
    sameSite: "lax",
    secure: request.nextUrl.protocol === "https:",
    httpOnly: true,
  });
}

/** Preserve Meta click id before we strip fbclid from the URL (needed for CAPI). */
function setMetaFbcCookie(request, response) {
  const fbclid = String(request.nextUrl.searchParams.get("fbclid") || "").trim();
  if (!fbclid) return;
  const existing = String(request.cookies.get("_fbc")?.value || "").trim();
  if (existing.includes(fbclid)) return;
  const fbc = buildFbcFromFbclid(fbclid);
  if (!fbc) return;
  response.cookies.set("_fbc", fbc, {
    path: "/",
    maxAge: 90 * 24 * 60 * 60,
    sameSite: "lax",
    secure: request.nextUrl.protocol === "https:",
    httpOnly: false,
  });
}

function withPaidCookie(request, response) {
  setPaidTrafficCookie(request, response, paidSourceFromRequest(request));
  setMetaFbcCookie(request, response);
  applyOrderAttributionCookies(request, response);
  return response;
}

function wwwToApexRedirect(request) {
  const raw = (request.headers.get("x-forwarded-host") || request.headers.get("host") || "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  if (!raw.startsWith("www.")) return null;
  const apex = raw.slice(4).split(":")[0];
  if (!apex || apex.startsWith("localhost") || apex.startsWith("127.")) return null;
  const dest = new URL(`https://${apex}${request.nextUrl.pathname}${request.nextUrl.search}`);
  return withPaidCookie(request, NextResponse.redirect(dest, 308));
}

const CITY_LANDING_RE =
  /^\/car-accessories-(gujranwala|lahore|karachi|islamabad|rawalpindi|faisalabad|multan|peshawar|sialkot)\/?$/i;

export async function middleware(request) {
  const wwwRedirect = wwwToApexRedirect(request);
  if (wwwRedirect) return wwwRedirect;

  const { pathname } = request.nextUrl;

  // Legacy /_next/image?url=res.cloudinary.com… — allow through; Cloudinary is live again.
  // (Previously redirected to /logo.png when the cloud was billing-disabled.)

  const lower = pathname.toLowerCase();

  // S10: Shopify/WordPress Atom+RSS leftovers — 410 (not soft HTML 404). Keep /feed/* live.
  if (isGoneAtomFeedPath(lower)) {
    return new NextResponse("Gone", {
      status: 410,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=86400",
      },
    });
  }

  // Junk URLs Google picked up from robots patterns / a stringified object
  // ("/admin*", "/checkout*", "/$", "/*", "/[object"). Not pages — 410 Gone.
  {
    let decoded = lower;
    try {
      decoded = decodeURIComponent(lower);
    } catch {
      /* keep raw */
    }
    if (/[*$]/.test(decoded) || decoded.includes("[object")) {
      return new NextResponse("Gone", {
        status: 410,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "public, max-age=86400",
        },
      });
    }
  }

  // Owner redirects from Admin > Redirects (exact path). Runs before the code maps so the
  // owner can override them. Only GET/HEAD; never for API or asset paths.
  if (
    (request.method === "GET" || request.method === "HEAD") &&
    !lower.startsWith("/api/") &&
    !lower.startsWith("/_next/")
  ) {
    const port = process.env.PORT || "3000";
    const hit = await resolveAdminRedirect(
      lower,
      `http://127.0.0.1:${port}/api/store/redirect-map`
    );
    if (hit) {
      const dest = new URL(hit.to, request.nextUrl.origin);
      return withPaidCookie(request, NextResponse.redirect(dest, hit.status));
    }
  }

  // S3: dead non-car legacy categories (zero clicks) + deleted homeware products → 410.
  // Redirecting fragrance paths stay 308.
  if (isGoneNonCarCategoryPath(lower)) {
    return new NextResponse("Gone", {
      status: 410,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=86400",
      },
    });
  }

  // S10: ?page=1 duplicates the base listing URL — 308 to the clean path (keep other params).
  // Covers /shop|/blogs|/cars|/sale plus /categories/* and /cars/* hubs (was index-only).
  if (
    isListingPathEligibleForPageOneStrip(lower) &&
    request.nextUrl.searchParams.get("page") === "1"
  ) {
    const dest = new URL(lower, request.nextUrl.origin);
    for (const [key, value] of request.nextUrl.searchParams.entries()) {
      const k = String(key).toLowerCase();
      if (k === "page") continue;
      if (STRIP_QUERY_KEYS.has(k) || k.startsWith("utm_")) continue;
      dest.searchParams.append(key, value);
    }
    return withPaidCookie(request, NextResponse.redirect(dest, 308));
  }

  // Public SEO URLs are /car-accessories-{city}; App Router needs /city/[city].
  // Rewrite (not redirect) so the browser URL stays hyphenated.
  {
    const cityMatch = lower.match(CITY_LANDING_RE);
    if (cityMatch) {
      const dest = request.nextUrl.clone();
      dest.pathname = `/city/${cityMatch[1].toLowerCase()}`;
      // ISR-friendly: avoid Set-Cookie on unpaid SEO hits so Cache-Control can stay public.
      const paid = paidSourceFromRequest(request);
      const res = NextResponse.rewrite(dest);
      if (paid) {
        withPaidCookie(request, res);
      } else {
        applyOrderAttributionCookies(request, res);
      }
      // A page that sets a cookie is this visitor's own: never share it from a cache.
      res.headers.set(
        "Cache-Control",
        res.headers.get("set-cookie")
          ? "private, no-store"
          : "public, s-maxage=3600, stale-while-revalidate=86400"
      );
      return res;
    }
    // Hide internal path — one hop to the public SEO URL.
    const internalCity = lower.match(
      /^\/city\/(gujranwala|lahore|karachi|islamabad|rawalpindi|faisalabad|multan|peshawar|sialkot)\/?$/
    );
    if (internalCity) {
      return withPaidCookie(
        request,
        redirectPath(request, `/car-accessories-${internalCity[1]}`, 308)
      );
    }
  }

  // Explicit deleted catalogue / car URLs (also in next.config; middleware covers edge cases).
  {
    const deletedDest = resolveDeletedPath(lower.replace(/\/+$/, "") || "/");
    if (deletedDest && deletedDest !== (lower.replace(/\/+$/, "") || "/")) {
      return withPaidCookie(request, redirectPath(request, deletedDest, 301));
    }
  }

  // Tier-3 R3 per-car clones → style universal parent (gated by TIER3_REDIRECTS_ENABLED).
  {
    const tier3Dest = resolveTier3RedirectPath(lower.replace(/\/+$/, "") || "/");
    if (tier3Dest) {
      return withPaidCookie(request, redirectPath(request, tier3Dest, 301));
    }
  }

  // Homepage ignores ?q= — SearchSuggest / JSON-LD SearchAction use /shop?q=
  if (lower === "/") {
    const q = String(request.nextUrl.searchParams.get("q") || "").trim();
    if (q) {
      const dest = new URL("/shop", request.nextUrl.origin);
      dest.searchParams.set("q", q);
      return withPaidCookie(request, NextResponse.redirect(dest, 308));
    }
  }

  // Linux hosts are case-sensitive — Google indexes /Categories/Exterior etc.
  if (pathname !== lower) {
    const caseSensitivePrefixes = [
      "/categories",
      "/collections",
      "/products",
      "/pages",
      "/blogs",
      "/cars",
      "/shop",
      "/sale",
      "/about",
      "/contact",
      "/faq",
      "/cash-on-delivery",
      "/cart",
      "/search",
      "/account",
      "/checkout",
      "/track-order",
    ];
    if (caseSensitivePrefixes.some((p) => lower === p || lower.startsWith(`${p}/`))) {
      return withPaidCookie(request, redirectPath(request, lower, 308));
    }
  }

  // Shopify singular /collection/:handle
  if (lower.startsWith("/collection/") && !lower.startsWith("/collections/")) {
    return withPaidCookie(
      request,
      redirectPath(request, `/collections/${lower.slice("/collection/".length)}`, 308)
    );
  }

  // Shopify blog home
  if (lower === "/blogs/news" || lower === "/blog/news") {
    return withPaidCookie(request, redirectPath(request, "/blogs", 308));
  }

  // S2a: /blogs/news/<handle> → closest live 200 page (single hop, 308).
  {
    const newsDest = resolveOldBlogNewsPath(lower.replace(/\/+$/, "") || "/");
    if (newsDest) {
      return withPaidCookie(request, redirectPath(request, newsDest, 308));
    }
  }

  // S1: /blogs?search|q|sort|filter stay reachable (noindex,follow + canonical /blogs).
  // Do not 308-collapse those query URLs — listingMetadata/robots handle indexing.

  // /cars index is not paginated — drop any remaining ?page=N Soft 404 / duplicate URLs.
  if (lower === "/cars" && request.nextUrl.searchParams.has("page")) {
    return withPaidCookie(request, NextResponse.redirect(new URL("/cars", request.url), 308));
  }

  // Soft-404 / duplicate deal facets — /sale is the money URL.
  if (lower === "/shop") {
    let dealsOrSale = false;
    for (const [key, value] of request.nextUrl.searchParams.entries()) {
      const k = String(key).toLowerCase();
      const v = String(value || "").toLowerCase();
      if ((k === "deals" || k === "sale") && (v === "1" || v === "true" || v === "yes")) {
        dealsOrSale = true;
        break;
      }
    }
    if (dealsOrSale) {
      return withPaidCookie(request, NextResponse.redirect(new URL("/sale", request.url), 308));
    }
  }

  // Duplicate catalog index — /shop is canonical. /products/:handle still 308s below.
  if (lower.replace(/\/+$/, "") === "/products") {
    return withPaidCookie(request, redirectPath(request, "/shop", 308));
  }

  // Shopify-era product URLs (+ variant/country/currency) → clean path in one hop.
  // Explicit fallbacks cover handles with no flat twin; otherwise strip brand suffix.
  // Cookie captures fbclid/utm before redirectPath strips them.
  // Also accept mistaken `/product/{slug}` (singular) — same canonical target.
  if (lower.startsWith("/products/") || lower.startsWith("/product/")) {
    const prefix = lower.startsWith("/products/") ? "/products/" : "/product/";
    const rest = lower.slice(prefix.length).replace(/\/+$/, "");
    if (rest && !rest.includes("/")) {
      const dest = resolveProductRedirectPath(rest);
      if (dest) {
        return withPaidCookie(request, redirectPath(request, dest, 308));
      }
      // No static mapping: singular /product/{slug} has no route of its own (GSC showed
      // 4 "Redirect error"/404 rows). Serve it through /products/[handle], which
      // DB-resolves (exact / previousSlugs / prefix / year drift) and 308s once.
      if (prefix === "/product/") {
        const url = request.nextUrl.clone();
        url.pathname = `/products/${rest}`;
        return withPaidCookie(request, NextResponse.rewrite(url));
      }
    }
  }

  // Dead flat slugs (no /products/ prefix) that still appear in GSC → closest live PDP.
  {
    const flat = lower.replace(/\/+$/, "") || "/";
    if (flat.length > 1 && !flat.slice(1).includes("/")) {
      const fallback = resolveFlatProductFallback(flat.slice(1));
      if (fallback && fallback !== flat) {
        return withPaidCookie(request, redirectPath(request, fallback, 308));
      }
    }
  }

  // Shopify /collections index → shop
  if (lower === "/collections" || lower === "/collections/") {
    return withPaidCookie(request, redirectPath(request, "/shop", 308));
  }

  // Fast path for known /collections/ handles (next.config also has these; middleware
  // covers edge cases when config redirects are skipped).
  if (lower.startsWith("/collections/")) {
    const handle = lower.slice("/collections/".length).replace(/\/+$/, "");
    if (handle && !handle.includes("/")) {
      const dest = resolveCollectionRedirect(handle);
      if (dest) {
        return withPaidCookie(request, redirectPath(request, dest, 308));
      }
    }
  }

  // Self-canonicalizing: strip leftover Shopify/tracking params on any other URL.
  {
    const kept = new URLSearchParams();
    let changed = false;
    for (const [key, value] of request.nextUrl.searchParams.entries()) {
      const k = String(key).toLowerCase();
      if (STRIP_QUERY_KEYS.has(k) || k.startsWith("utm_")) {
        changed = true;
        continue;
      }
      kept.append(key, value);
    }
    if (changed) {
      const dest = new URL(request.nextUrl.pathname, request.nextUrl.origin);
      const qs = kept.toString();
      if (qs) dest.search = qs;
      return withPaidCookie(request, NextResponse.redirect(dest, 308));
    }
  }

  const isAccountProtected =
    pathname.startsWith("/account/") &&
    !pathname.startsWith("/account/login") &&
    !pathname.startsWith("/account/register") &&
    !pathname.startsWith("/account/forgot-password") &&
    !pathname.startsWith("/account/reset-password");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-cc-pathname", pathname);
  const paidSource = paidSourceFromRequest(request);
  if (paidSource) requestHeaders.set("x-cc-paid", paidSource);
  const inboundReferer = request.headers.get("referer") || "";
  if (inboundReferer) requestHeaders.set("x-cc-referer", inboundReferer);

  let response = NextResponse.next({ request: { headers: requestHeaders } });
  setPaidTrafficCookie(request, response, paidSource);
  setMetaFbcCookie(request, response);
  // Only stamp path cookie for paid landings — setting it on every product slug
  // forced Cache-Control: private, no-store on catalog HTML.
  if (paidSource) {
    response.cookies.set("cc_path", pathname, {
      path: "/",
      maxAge: 120,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
      httpOnly: true,
    });
  }
  let aiHit = null;

  if (!shouldSkipAiVisitPath(pathname) && !shouldSkipAiVisitRequest(request)) {
    const userAgent = request.headers.get("user-agent") || "";
    const referrer = request.headers.get("referer") || "";
    aiHit = classifyAiTraffic({
      userAgent,
      referrer,
      url: request.nextUrl,
    });
    if (aiHit?.matched) {
      // Loopback avoids Traefik; internal token works in Edge without runtime secrets.
      const port = process.env.PORT || "3000";
      const ingestUrl = `http://127.0.0.1:${port}/api/analytics/ai-visit`;
      const secret =
        process.env.AI_VISIT_INGEST_SECRET ||
        process.env.REVALIDATE_SECRET ||
        process.env.CRON_SECRET ||
        "";
      const headers = {
        "content-type": "application/json",
        "x-internal-ai-ingest": AI_INGEST_INTERNAL_TOKEN,
      };
      if (secret) headers["x-ai-visit-secret"] = secret;
      fetch(ingestUrl, {
        method: "POST",
        headers,
        body: JSON.stringify({
          path: pathname,
          source: aiHit.source,
          detection: aiHit.detection,
          userAgent: aiHit.userAgent,
          referrer: aiHit.referrer,
          referrerQuery: aiHit.referrerQuery,
          method: request.method,
        }),
      }).catch(() => {});
    }
  }

  if (isAccountProtected) {
    const token =
      request.cookies.get(STORE_JWT_COOKIE_NAME)?.value ||
      request.cookies.get(STORE_JWT_COOKIE_NAME_LEGACY)?.value ||
      request.cookies.get("sialkot_store_token")?.value ||
      request.cookies.get("sialkot_store_token_legacy")?.value;
    if (!token) {
      response = NextResponse.redirect(new URL("/account/login", request.url));
    } else {
      const secret = process.env.JWT_SECRET;
      if (!secret) {
        response = NextResponse.redirect(new URL("/account/login", request.url));
      } else {
        try {
          const { payload } = await jwtVerify(token, new TextEncoder().encode(secret));
          if (payload?.type !== "store_customer" || !payload?.sub) {
            response = NextResponse.redirect(new URL("/account/login", request.url));
          }
        } catch {
          response = NextResponse.redirect(new URL("/account/login", request.url));
        }
      }
    }
  }

  if (aiHit) {
    applyAiAttributionCookies(request, response, aiHit);
  }
  applyOrderAttributionCookies(request, response);

  // Catalogue HTML: when middleware did not Set-Cookie, advertise ISR-friendly
  // shared caching for CDN / Traefik. Keep private for cart/checkout/account.
  try {
    const setCookie = response.headers.getSetCookie?.() || [];
    const wroteCookie =
      setCookie.length > 0 || Boolean(response.headers.get("set-cookie"));
    const segments = lower.replace(/\/+$/, "").split("/").filter(Boolean);
    const reserved = new Set([
      "api",
      "account",
      "checkout",
      "cart",
      "wishlist",
      "compare",
      "track-order",
    ]);
    const isPrivate =
      segments[0] && reserved.has(segments[0]);
    const isCatalog =
      segments.length === 0 ||
      ["categories", "cars", "blogs", "shop", "sale", "faq", "about", "contact"].includes(
        segments[0]
      ) ||
      String(segments[0] || "").endsWith("-policy") ||
      segments[0] === "terms-conditions" ||
      segments[0] === "cash-on-delivery" ||
      (segments.length === 1 && !reserved.has(segments[0]));
    // RSC payloads and redirects vary by router headers (the _rsc hash check answers 307 with a
    // header-specific target). Publicly caching them can replay a stale target and loop prefetches.
    // Next strips _rsc from nextUrl, so also read the raw URL and the router headers.
    const isRsc =
      request.headers.get("rsc") === "1" ||
      request.headers.has("next-router-prefetch") ||
      request.headers.has("next-router-state-tree") ||
      /[?&]_rsc=/.test(request.url) ||
      request.nextUrl.searchParams.has("_rsc");
    const isRedirect = response.status >= 300 && response.status < 400;
    if (isPrivate || isRsc) {
      // Never let a browser or proxy store router payloads/redirects: a stored 307 between two
      // _rsc hashes replays forever (ERR_TOO_MANY_REDIRECTS on the /sale prefetch).
      response.headers.set("Cache-Control", "private, no-store");
    } else if (!wroteCookie && isCatalog && !isRedirect) {
      // max-age=0: browsers revalidate. RSC/prefetch stay private no-store above, so SWR here
      // only applies to document HTML (safe). Align s-maxage with homepage revalidate=600.
      response.headers.set(
        "Cache-Control",
        "public, max-age=0, s-maxage=600, stale-while-revalidate=3600"
      );
    }
  } catch {
    /* ignore */
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all paths except static assets / liveness probe.
     * /_next/image is included so disabled Cloudinary optimizer URLs can be short-circuited.
     * Includes public pages (for AI logging) and /account/* (for auth).
     */
    "/_next/image",
    "/((?!_next/static|favicon.ico|api/health|media/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map)$).*)",
  ],
};
