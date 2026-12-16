/** @type {import('next').NextConfig} */
import bundleAnalyzer from "@next/bundle-analyzer";
import { buildLegacyRedirects } from "./lib/legacyHandleMaps.mjs";
import { DELETED_URL_REDIRECTS } from "./lib/deletedUrlRedirects.mjs";
import { OLD_BLOG_NEWS_REDIRECTS } from "./lib/oldBlogNewsRedirects.mjs";
import { VEHICLE_SLUG_REDIRECTS } from "./lib/vehicleSlugRedirects.mjs";
import { collapseRedirectChains } from "./lib/redirectChains.mjs";
import { TRY_ON_PUBLIC } from "./lib/tryOn/public.mjs";

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

const nextConfig = {
  async redirects() {
    // One hop only: alias → old category → merged category becomes alias → merged category.
    return collapseRedirectChains([
      // Old computer-made car pictures → the real photos (Google Images still knows the old addresses).
      { source: "/vehicle-photos/:file", destination: "/real-cars/:file", permanent: true },
      ...(TRY_ON_PUBLIC ? [] : [{ source: "/try-on", destination: "/cars", permanent: false }]),
      // Deleted catalogue / car URLs → live parents (SEO audit 16 Oct 2026).
      ...DELETED_URL_REDIRECTS,
      // Explicit /cars slug variants → live hubs (T10a, 2026-11-10).
      ...VEHICLE_SLUG_REDIRECTS,
      // Shopify /blogs/news/<handle> → closest live page (S2a, no 410s).
      ...OLD_BLOG_NEWS_REDIRECTS,
      {
        source: "/posts",
        destination: "/blogs",
        permanent: true,
      },
      // Common account URLs people type or old links use (were 404).
      { source: "/login", destination: "/account/login", permanent: true },
      { source: "/signin", destination: "/account/login", permanent: true },
      { source: "/register", destination: "/account/register", permanent: true },
      { source: "/signup", destination: "/account/register", permanent: true },
      { source: "/my-account", destination: "/account", permanent: true },
      { source: "/track", destination: "/track-order", permanent: true },
      {
        source: "/posts/:slug",
        destination: "/blogs/:slug",
        permanent: true,
      },
      // Shopify-era CMS slugs that do not match new-site paths (must be before /pages/:slug)
      {
        source: "/pages/track-your-order",
        destination: "/track-order",
        permanent: true,
      },
      {
        source: "/pages/home",
        destination: "/",
        permanent: true,
      },
      {
        source: "/home",
        destination: "/",
        permanent: true,
      },
      {
        source: "/pages/why-crazzycars-pk",
        destination: "/about",
        permanent: true,
      },
      {
        source: "/why-crazzycars-pk",
        destination: "/about",
        permanent: true,
      },
      {
        source: "/pages/about-us-crazzycars-pk",
        destination: "/about",
        permanent: true,
      },
      {
        source: "/about-us-crazzycars-pk",
        destination: "/about",
        permanent: true,
      },
      {
        source: "/collections",
        destination: "/shop",
        permanent: true,
      },
      {
        source: "/pages/contact-1",
        destination: "/contact",
        permanent: true,
      },
      {
        source: "/pages/shipping-and-delivery-policy",
        destination: "/shipping-policy",
        permanent: true,
      },
      {
        source: "/pages/return-refund-policy",
        destination: "/returns-policy",
        permanent: true,
      },
      {
        source: "/returns",
        destination: "/returns-policy",
        permanent: true,
      },
      {
        source: "/return-policy",
        destination: "/returns-policy",
        permanent: true,
      },
      {
        source: "/refund-policy",
        destination: "/returns-policy",
        permanent: true,
      },
      {
        source: "/terms",
        destination: "/terms-conditions",
        permanent: true,
      },
      {
        source: "/terms-and-conditions",
        destination: "/terms-conditions",
        permanent: true,
      },
      {
        source: "/pages/terms-of-service",
        destination: "/terms-conditions",
        permanent: true,
      },
      {
        source: "/ai-catalog.json",
        destination: "/feed/ai-catalog.json",
        permanent: true,
      },
      {
        source: "/.well-known/ai-catalog.json",
        destination: "/feed/ai-catalog.json",
        permanent: true,
      },
      // Short Shopify / leftover handles → canonical paths (before /pages/:slug)
      ...buildLegacyRedirects(),
      {
        source: "/pages/:slug",
        destination: "/:slug",
        permanent: true,
      },
      // /products/:slug is handled in middleware (next.config redirects preserve
      // ?variant=&country=&currency=, which created GSC "alternate canonical" noise).
      // Shopify blog / cart / search leftovers
      {
        source: "/blogs/news",
        destination: "/blogs",
        permanent: true,
      },
      {
        source: "/blog/news",
        destination: "/blogs",
        permanent: true,
      },
      // /cart must stay reachable — cart drawer deep-links and abandoned-cart recover
      // URLs use /cart. Do not 308 it to /shop (that broke the dedicated cart page).
      {
        source: "/search",
        destination: "/shop",
        permanent: true,
      },
      {
        source: "/collection/:slug",
        destination: "/collections/:slug",
        permanent: true,
      },
      {
        source: "/tracking",
        destination: "/track-order",
        permanent: false,
      },
      {
        source: "/track",
        destination: "/track-order",
        permanent: false,
      },
    ]);
  },
  // Required for Docker/Coolify (output: .next/standalone)
  output: "standalone",
  poweredByHeader: false,
  // Keep false so patch-html-css-defer.cjs can rewrite plain text/html.
  // Compression is Traefik middleware `crazzycars-compress` in
  // deploy/traefik/crazzycars.yml (/data/coolify/proxy/dynamic/crazzycars.yml).
  // Do NOT leave both off — 318548a shipped uncompressed and PSI LCP jumped +0.9s.
  compress: false,
  reactStrictMode: false,
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },
  images: {
    // Legacy Cloudinary + Shopify still appear in Mongo until rehost finishes.
    // New uploads use same-origin /media (raw <img>, not next/image optimizer).
    remotePatterns: [
      {
        protocol: "https",
        hostname: "crazzycars.pk",
        pathname: "/media/**",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "cdn.shopify.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "upload.wikimedia.org",
        pathname: "/**",
      },
    ],
    formats: ["image/webp", "image/avif"],
    // Optimized derivatives stay warm — first hit is slow, repeat views stay cheap.
    minimumCacheTTL: 60 * 60 * 24 * 30,
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 360, 400, 480],
  },
  experimental: {
    // Critters only runs on Pages router (noop for App Router). Do NOT enable
    // experimental.inlineCss: it inlines ~180KB into <style> AND duplicates it
    // inside the RSC payload (~2× HTML). Critical CSS + deferred stylesheets
    // are handled in app/layout.js instead.
    optimizeCss: true,
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "X-DNS-Prefetch-Control",
            value: "on",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; upgrade-insecure-requests",
          },
        ],
      },
      {
        source: "/api/settings",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=60, stale-while-revalidate=300",
          },
        ],
      },
      {
        source: "/api/banners",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=60, stale-while-revalidate=300",
          },
        ],
      },
      {
        source: "/api/products",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=60, stale-while-revalidate=300",
          },
        ],
      },
      {
        source: "/api/car-catalog",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=300, stale-while-revalidate=600",
          },
        ],
      },
      {
        source: "/api/categories/tree",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=60, stale-while-revalidate=300",
          },
        ],
      },
      {
        source: "/api/products/fitment",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=60, stale-while-revalidate=300",
          },
        ],
      },
      // Private / customer / write APIs — never shared-cache
      {
        source: "/api/customer/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
      {
        source: "/api/account/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
      {
        source: "/api/checkout/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
      {
        source: "/api/analytics/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
      {
        source: "/api/orders/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
      {
        source: "/api/payment/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
      {
        source: "/api/auth/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
      {
        source: "/api/coupons/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
      {
        source: "/api/revalidate",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
      {
        source: "/api/contact",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
      // Long-lived caching for static chunks is production-only: in dev it makes
      // browsers serve stale code after edits.
      ...(process.env.NODE_ENV === "production"
        ? [
            {
              source: "/_next/static/:path*",
              headers: [
                {
                  key: "Cache-Control",
                  value: "public, max-age=31536000, immutable",
                },
              ],
            },
          ]
        : []),
      // Real car photos. New photo = new file name, so browsers may keep them long.
      { source: "/try-on/:file(.+\\.webp)", headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=604800" }] },
      { source: "/real-cars/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=604800" }] },
      {
        source: "/sitemap.xml",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=86400, stale-while-revalidate=3600",
          },
        ],
      },
      {
        source: "/robots.txt",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=86400",
          },
        ],
      },
      // Must stay last: replaces the site CSP for uploaded media so any
      // scriptable file (e.g. legacy SVG) opened directly cannot run script.
      ...["/media/:path*", "/api/media/:path*"].map((source) => ({
        source,
        headers: [
          // Cache-Control / CDN-Cache-Control for media are set in
          // app/api/media/[...path]/route.js. Set here they also land on 404s, so a
          // photo requested before its copy was built stays "missing" for 30 days.
          {
            key: "Content-Security-Policy",
            value: "default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'unsafe-inline'; sandbox",
          },
        ],
      })),
    ];
  },
  async rewrites() {
    // Public CDN-style URLs → API route (reliable under Coolify standalone)
    return [{ source: "/media/:path*", destination: "/api/media/:path*" }];
  },
};

export default withBundleAnalyzer(nextConfig);
