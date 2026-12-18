# CrazzyCars.pk — SEO architecture map (Phase 0, 19 Dec 2026)

Confirmed from the code, not assumed. Paths are relative to the repo root.

## Apps
| App | Path | Live URL | Stack |
|---|---|---|---|
| Storefront | `storecraft-store/` | https://crazzycars.pk | Next.js 16 App Router (Turbopack), RSC, Mongoose |
| Admin | `storecraft-admin/` | https://admin.crazzycars.pk | Next.js 16, Mongoose, same MongoDB |
| Tests | `tests/` | — | `node --test` (see root README) |

Database: MongoDB (ObjectId product IDs confirmed). Store models: `storecraft-store/lib/models/*.model.js`
(Product, Category, CarCatalog, CarModel, Vehicle, BlogPost, Page, Review, Order, Settings, Shipping, ShippingZone …).
Admin has extra models incl. **`Redirect.model.js`** (fromPath/toPath/type).

> **Gap found:** the storefront never reads the admin `Redirect` collection (no reference to `fromPath`
> anywhere in `storecraft-store`). Redirects added in Admin > Redirects have no effect today.

Deploy: Coolify builds branch `vps-test` (store + admin). Pushing there = live in ~3 min.

## Where each SEO output is generated
| Output | File |
|---|---|
| robots.txt | `storecraft-store/app/robots.js` + `lib/seo/robotsTxt.js` (private paths, filter-query disallows, allow list) |
| Sitemap index | `app/sitemap.xml/route.js`, shared `lib/sitemap/{entries,route,xml}.js` |
| Child sitemaps | `app/sitemap-{products,per-car,categories,cars,pages,blog,images}.xml/route.js` |
| llms.txt / llms-full.txt | `app/llms.txt/route.js`, `app/llms-full.txt/route.js`, facts in `lib/llmsStoreFacts.js` |
| ai.txt | `app/ai.txt/route.js` |
| /.well-known/ai.json | `app/.well-known/ai.json/route.js` |
| /ai/catalog, /feed/ai-catalog.json | `app/ai/catalog`, `app/feed/ai-catalog.json/route.js`, `lib/aiCatalog.js` |
| Merchant feed | `app/feed/products.xml/route.js`, `lib/merchantFeed.js` |
| JSON-LD builders | `lib/seo/jsonld.js` (product, breadcrumb, collection, organization, website, home hub), `lib/schema/merchantReturnPolicy.mjs`, `lib/safeJsonLd.js` |
| JSON-LD on pages | `app/layout.js`, `app/page.jsx`, `app/[slug]/page.jsx` (products), `app/categories/[slug]`, `app/cars/[slug]`, `app/blogs/[slug]`, `app/posts/[slug]`, `app/city/[city]`, `app/faq`, `app/cash-on-delivery`, `app/advance-payment`, `app/shop`, `app/sale`, `app/contact`, `app/founder`, `components/home/HomeSeoIntro.jsx` |
| Titles / descriptions / canonical / OG | `generateMetadata` in each page; helpers `lib/pageMetadata.js`, `lib/safeMetadata.js`, `lib/seo/{productSeoMeta,metaDescription,brandedTitle,perCarTitle,productTitleFit,carPageMeta2026-10.mjs}` |
| Robots meta | `lib/seo/robotsMeta.js` |
| hreflang | `lib/seo/pakistanAlternates.js` |
| Redirects / 410 | `storecraft-store/middleware.js` in this order: www→apex, `.atom` 410, non-car categories 410 (`lib/goneCategoryPaths.mjs`), tier-3 map (`lib/seo/tier3Redirects.mjs`), deleted URLs (`lib/deletedUrlRedirects.mjs`), old blog news (`lib/oldBlogNewsRedirects.mjs`), `/products/*` & `/product/*` (`lib/productFallbackRedirects.mjs`), `/collections/*` (`lib/collectionRedirectMap.mjs`), car slugs (`lib/vehicleSlugRedirects.mjs`, `lib/seo/generationAliases.js`), `?page=1` strip (`lib/listingPageOneRedirect.mjs`), tracking-param strip (`lib/stripQueryKeys.mjs`). Inactive products: `lib/inactiveProductRedirect.js`. |
| GA4 | `lib/ga4.js` (`ga4Purchase` etc.), fired from `components/store/CheckoutSuccessView.jsx`. Meta Pixel: `lib/metaPixel.js`. Meta CAPI: `lib/metaCapi.js` (out of scope). |
| Reviews | Store `lib/reviewRequest*.js`, `app/review`, admin Reviews pages |
| City pages | `app/city/[city]`, `lib/cityLandingPages.js` |

Note: Next 16 streams `<title>`/meta into `<body>` for normal browsers; Googlebot gets them in `<head>`.
Crawlers we write must read metadata from the whole document.

## Commands
- Store dev: `cd storecraft-store && npm run dev` · build: `npm run build` (runs `scripts/check-policy-literals.mjs` first)
- Admin build: `cd storecraft-admin && npx next build`
- Unit tests (repo root): `node --experimental-strip-types --import ./tests/alias-loader.mjs --test tests/*.test.js tests/*.test.mjs tests/*.test.ts`
- SEO crawl (read-only, live or preview): `node scripts/seo/crawl.mjs [--base URL] [--tag NAME]` →
  `reports/seo/<tag>-<date>.{csv,md,json}`; re-summarise: `--from-json <file>`.
