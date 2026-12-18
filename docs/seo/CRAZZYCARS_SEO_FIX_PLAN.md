# CrazzyCars.pk — SEO, GEO and AEO fix plan for Claude Code

> **How to use this file:** put it in the root of the CrazzyCars repository and tell Claude Code:
> `Read CRAZZYCARS_SEO_FIX_PLAN.md and carry it out, phase by phase. Stop and ask me at every "OWNER CHECK".`

---

## 0. Your role, the goal and the rules

You are a senior technical SEO engineer and full-stack developer working inside the CrazzyCars.pk codebase. CrazzyCars.pk is an online car-accessories store based in Gujranwala, Pakistan (founded 2023, founder Hussnain Kamran). It sells exterior styling (splitters, side skirts, spoilers, body kits, mirror covers), interior carbon trims, LED lighting, floor mats and gadgets for Pakistani-market cars. Prices are in PKR. Most orders are Cash on Delivery with a small booking advance.

**Goal:** take the site from its current audit grades to A+ in every area below, without breaking checkout, orders, prices or the admin.

| Area | Current grade | Target |
| --- | --- | --- |
| Technical SEO (crawl, index, redirects) | B+ | A+ |
| On-page SEO | A- | A+ |
| Structured data | A- | A+ |
| Content | B | A+ |
| GEO (visibility in AI assistants) | B- | A+ |
| AEO (answer readiness) | B | A+ |
| Local SEO, reviews, trust | C | A+ |
| Analytics and tracking | C+ | A+ |

**What the site is built on (confirm in Phase 0, do not assume):**
- Storefront: `https://crazzycars.pk` — Next.js (App Router, React Server Components; responses vary on `rsc` and `next-router-*` headers), server-rendered HTML.
- Admin: `https://admin.crazzycars.pk` — custom admin with Dashboard, Catalog (Categories, Car catalog, Products, Product options), Reviews, Orders, Blog manager, Pages, Redirects, Website Check, Settings (General, SEO, City pages, About page, etc.).
- Database: product IDs look like MongoDB ObjectIds (e.g. `6a5d227489c0c8d16c692072`) — confirm.
- Existing SEO plumbing that already works well and must be preserved: sitemap index with 7 child sitemaps, robots.txt, `/llms.txt`, `/llms-full.txt`, `/ai.txt`, `/.well-known/ai.json`, `/ai/catalog`, `/feed/ai-catalog.json`, `/feed/products.xml`, JSON-LD for AutoPartsStore, WebSite, Product, Offer (with shippingDetails and MerchantReturnPolicy), BreadcrumbList, FAQPage, CollectionPage, BlogPosting, ProfilePage, hreflang `en-PK` + `x-default`, self-referencing canonicals, Core Web Vitals all green (416 good URLs, 0 poor).

**Ground rules (non-negotiable):**
1. Work on a new git branch (`seo/a-plus`). Small, focused commits, one fix per commit, with clear messages.
2. Never delete products, orders, customers or reviews from the database. Prefer flags (draft, noindex, redirect) over deletion.
3. Never change a product's price, stock or fitment data unless this plan says so explicitly.
4. Never invent facts: no fake reviews, ratings, prices, delivery times, phone numbers or fitment claims. If a value is unknown, leave a clearly marked TODO and list it in the final report.
5. Never send messages to customers automatically. Review requests must be one-click actions the owner triggers (a `wa.me` link that opens WhatsApp with the text pre-filled).
6. Every redirect is a single-hop 301 to a URL that returns 200 and is indexable. No chains, no loops, never redirect to a `noindex` page.
7. Every change ships with an automated check (Phase 10) so it cannot silently regress.
8. Do not deploy to production yourself. Prepare everything, run all checks locally or on a preview deployment, then stop at the OWNER CHECK at the end.
9. **Out of scope:** the Meta Conversions API access token. Do not touch it.
10. When something in this plan conflicts with what you find in the code, trust the code, note the difference, and ask.

---

## 1. OWNER DECISIONS (defaults are used if the owner does not answer)

Ask the owner these at the start, in one message. If there's no answer, use the default and record it in the final report.

| # | Decision | Default |
| --- | --- | --- |
| D1 | Primary phone number shown in schema, llms.txt, AI catalog, footer and contact page. Today two numbers are used: **+92 330 7767799** (in JSON-LD `telephone`, Offer seller, `/ai/catalog`) and **0328 4010007** (Admin Settings > General > Phone, llms.txt "WhatsApp", order-tracking error message). | Keep both, but label clearly: phone = the one in Admin Settings > General > Phone; WhatsApp = the other. Both read from Settings, never hard-coded. |
| D2 | WhatsApp number (Admin Settings > General > "WhatsApp (digits)" is currently **empty**). | `923284010007` |
| D3 | Templated per-car variant products (e.g. "Haval H6 HEV Facelift 2025–2026 Smooth black front splitter"): keep each indexable, or index only those with real search demand? | Index only variants listed in `sitemap-per-car.xml` plus any variant with ≥1 order or ≥20 Search Console impressions; set the rest to `noindex, follow`, drop them from sitemaps and never redirect anything to them. |
| D4 | The 9 city landing pages (`/car-accessories-<city>`): localise them with real data, or merge them into one delivery page? | Localise with real, data-driven blocks (Phase 6.5). Merge any city whose page still has fewer than 30 impressions in 90 days after the change. |
| D5 | Paginated listing pages (`?page=2` and up) are currently `noindex, follow`. | Switch to `index, follow` with a self-referencing canonical and "– Page N" in the title (Phase 2.6). |
| D6 | Body kits are "freight collect" (customer pays the courier on collection). Is there a typical freight range in PKR we can publish? | No published figure; leave `shippingDetails` out of those Offers (a Merchant listings warning, not an error) rather than publish a fake rate. |

---

## 2. Facts from the audit you are working from (19 December 2026)

**Search Console (domain property, last 3 months, 17 Sep – 16 Dec 2026)**
- 2,496 clicks, 61,902 impressions, CTR 4.0%, average position 8.7. Mobile = 2,135 clicks.
- Product snippets: 1,123 clicks from 20,396 impressions. Review snippets: 2 clicks from 10 impressions.
- Indexed: 794. Not indexed: 1,308 — Page with redirect 634, Not found (404) 260, Discovered – currently not indexed 196, Crawled – currently not indexed 104, Excluded by noindex 43, Soft 404 25, Alternate page with proper canonical 23, Blocked by robots.txt 14, Redirect error 8, Other 4xx 1.
- Merchant listings: 311 valid, 0 invalid. Warnings: missing `shippingDetails` on 40 items, missing `transitTime` on 1, missing `validFrom` on 1.
- Core Web Vitals: 416 good on mobile and desktop, 0 poor.

**Head terms ranking too low**

| Query | Impressions (3 mo) | Avg position |
| --- | --- | --- |
| car accessories | 85 | 25.7 |
| car accessories pakistan | 52 | 22.3 |
| car accessories in pakistan | 39 | 37.1 |
| car accessories online pakistan | 15 | 41.7 |
| honda city accessories | 18 | 22.6 |
| honda city accessories pakistan | 12 | 25.0 |
| suzuki swift accessories | 14 | 31.9 |
| haval h6 accessories pakistan | 14 | 34.2 |
| suzuki alto accessories | 19 | 29.7 |
| toyota yaris accessories pakistan | 16 | 29.5 |
| kia sportage accessories pakistan | 12 | 25.2 |
| deepal s05 accessories | 11 | 28.9 |
| steering wheel cover | 18 | 21.4 |
| led lights for car | 16 | 40.7 |
| car headlights | 19 | 34.6 |
| corolla body kit | 16 | 27.7 |
| toyota corolla body kit | 16 | 24.6 |
| honda city body kit | 19 | 24.1 |

**Quick CTR wins (page-one position, almost no clicks)** — the "likely page" column is a best guess; confirm with the owner's Search Console (Performance > filter by query > Pages tab) before editing.

| Query | Impressions | Position | Clicks | Likely ranking page |
| --- | --- | --- | --- | --- |
| civic x interior | 260 | 5.4 | 0 | `/products-honda-civic-x-carbon-fiber-interior-trim-kit-2016-2021` or `/cars/honda-civic-x-2016-2021` |
| side skirts | 119 | 6.6 | 0 | `/categories/splitters-side-skirts` |
| honda city body kit price in pakistan | 114 | 4.9 | 1 | `/honda-city-2008-2014-complete-body-kit` |
| quarter glass | 112 | 7.6 | 0 | `/categories/quarter-window-louvers` |
| led indicator | 58 | 8.3 | 0 | `/categories/led-indicator-lights` |
| honda civic x interior | 53 | 1.3 | 0 | same as "civic x interior" |
| corolla x bumper price in pakistan | 54 | 9.7 | 0 | Corolla E170 car page or a bumper product |
| grande steering wheel / grande paddle shifter | 45 / 42 | 8.6 / 9.9 | 0 / 0 | Corolla Grande steering trim / paddle shifter products |
| ambient light for car price in pakistan | 93 | 11.3 | 1 | `/categories/interior-lights` |
| car interior lights | 76 | 9.5 | 1 | `/categories/interior-lights` |

**Top pages by clicks:** `/` (206 clicks, pos 12.9), `/car-heads-up-display-hud` (84), `/devil-eye-led-rear-windshield-light` (74), `/categories/interior-lights` (67, 1,898 impressions, pos 11.4), `/categories/quarter-window-louvers` (58), `/toyota-corolla-2012-top-ac-panel` (50), `/cars/toyota-corolla-e140-2009-2014` (45), `/categories/splitters-side-skirts` (41, 1,437 impressions), `/honda-city-2008-2014-complete-body-kit` (41), `/osram-projector-lights-3-colour-premium-quality` (41).

**Brand confusion:** "crazy cars" 128 impressions at 2.3% CTR; "crazzy cars nashik" (an Indian business) 24 impressions; also "car craze", "carcraze", "crazy car", "crazycars".

**GA4 (last 28 days, 21 Nov – 18 Dec 2026):** 9,981 sessions. Paid Social 5,124; Organic Search 1,797; Organic Social 1,484; Direct 1,347; AI Assistant 26 (84.6% engagement, 11.54% key-event rate vs 1.42% site-wide). GA4 revenue **$2,104.32** vs admin **Rs 931,010 from 164 orders (30 days)** ≈ $3,300 — GA4 under-reports. Measurement ID `G-T3DNF7S7CQ`.

**Admin (last 30 days):** AOV Rs 5,677, 8,431 visitors, 2% conversion, 25% repeat customers. Top order cities: Lahore 17, Islamabad 16, Karachi 15, Quetta 9, Sialkot 7. 5.4% of sales are in "Uncategorized" products. Website Check (10 Dec): 859 products checked, 25 products with no price, 4 with no category.

**Reviews (Admin > Reviews, last 60 days):** 156 delivered, 42 asked by email, 0 opened the link, 0 reviews left, 108 never asked (no email; WhatsApp only). Google Business Profile: 4.9★ from 7 reviews. GBP link `https://g.page/r/CYWo8sid7vn5EBM`, review link `https://g.page/r/CYWo8sid7vn5EBM/review`. Admin Settings > General > "sameAs URLs" is **empty**.

**Off-site (GEO):** a web search for "crazzycars.pk" returned no third-party pages about the store. Answers to "best car accessories online store Pakistan" cite PakWheels, Sehgal Motors, AutoAxis, Autostore and Autohub.

---

## Phase 0 — Discovery and baseline (do this first, change nothing)

1. Map the repository: storefront app, admin app, shared packages, database models (Product, Category, Car/Generation, BlogPost, Page, Redirect, Review, Order, Settings), API routes, and where each of these is generated:
   - `robots.txt`, every sitemap, `llms.txt`, `llms-full.txt`, `ai.txt`, `/.well-known/ai.json`, `/ai/catalog`, `/feed/ai-catalog.json`, `/feed/products.xml`
   - every JSON-LD block (search for `application/ld+json`, `@context`, `schema.org`)
   - `<title>`, meta description, canonical, robots meta, hreflang, Open Graph (look for `generateMetadata` / `metadata` exports)
   - redirect handling (middleware, `next.config` redirects, the admin Redirects collection) and 404/410 handling
   - GA4 / gtag events, especially `purchase`
2. Write `docs/seo/ARCHITECTURE.md` summarising the above with file paths.
3. Build and run the project locally (or against a preview deployment). Record the commands in `docs/seo/ARCHITECTURE.md`.
4. Build a crawler script `scripts/seo/crawl.ts` (Node, no external SaaS) that:
   - reads every URL from `/sitemap.xml` and its children, plus every URL in Appendix A–F of this file;
   - for each URL records: final status, redirect chain (each hop), final URL, `<title>` (+ length), meta description (+ length), canonical, robots meta, X-Robots-Tag header, H1 count and text, H2 list, word count of main content, image count and missing-alt count, JSON-LD `@type`s and whether each block parses, hreflang, HTML byte size;
   - writes `reports/seo/baseline-<date>.csv` and `reports/seo/baseline-<date>.md` (summary: counts by status, chains, loops, redirects to non-200 or noindex, duplicate titles/descriptions, missing H1, multiple H1, JSON-LD parse errors).
5. Commit the script and baseline report. Show the owner the summary.

---

## Phase 1 — Redirects, dead URLs and index hygiene

### 1.1 Redirect rules (code, not one-by-one admin entries)
Implement a single, tested redirect resolver (middleware or route handler, whichever fits the architecture) that runs **before** the 404 handler, in this order:

1. **Exact matches** from the admin Redirects collection (keep the admin as the owner's override).
2. **Legacy Shopify patterns** (keep the ones that already work; make sure all of these do):
   - `/products/<slug>` and `/product/<slug>` → `/<slug>` after stripping a trailing `-crazzycars-pk`, if that product exists and is indexable.
   - `/<slug>-crazzycars-pk` → `/<slug>`.
   - `/collections/<handle>` (and `.atom`) → the mapped category or car page; keep a mapping table in code for handles like `carbon-fiber-car-accessories-shop-online-crazzycars-pk` → `/categories/carbon-fiber`, `honda-accessories-shop-by-model-crazzycars-pk` → `/cars` filtered to Honda (or `/cars`), `toyota-accessories-shop-by-model-crazzycars-pk`, `hyundai-accessories-shop-by-model-crazzycars-pk`, `toyota-vitz-accessories-shop-online-crazzycars-pk` → the Vitz car page, `multimedia-steering-controls` → `/categories/multimedia-steering-controls`, `car-splitters-side-skirts` → `/categories/splitters-side-skirts`, `led-indicator-lights` → `/categories/led-indicator-lights`, `all` → `/shop`.
   - `/blogs/news/<slug>` → `/blogs/<slug>` if it exists, else the closest topical post, else the matching car/category hub (never a random post).
   - `/pages/<slug>` → mapped page: `about-us-crazzycars-pk` and `why-crazzycars-pk` → `/about`, `faq` → `/faq`, `return-refund-policy-1` → **`/returns-policy`** (this one is currently broken: it redirects to `/return-refund-policy-1`, which 404s), `track-your-order` → `/track-order`.
   - Trailing slash: `/<path>/` → `/<path>` (e.g. `/products/suzuki-alto-660cc-lava-style-smoke-tail-lights-rear-lamps-pair-crazzycars-pk/`).
3. **Old car-page slugs** → current car page. Build an alias field on the Car/Generation model (`aliases: string[]`) and resolve from it. Known aliases still returning 404 or needing confirmation:
   - `/cars/hyundai-elantra-ad-2016-2020`, `/cars/elantra-2020-2024-cn7`, `/cars/hyundai-elantra-2020-2024-2020-elantra-2020-2024-cn7`, `/cars/hyundai-elantra-hybrid-2025-present-cn7-facelift`
   - `/cars/sonata-2020-2024-dn8`, `/cars/hyundai-sonata-2020-sonata-2020-2024-dn8`
   - `/cars/hyundai-tucson-hybrid-2025-present`, `/cars/tucson-hybrid-2025-nx4`, `/cars/hyundai-tucson-hybrid-2020-elantra-hybrid-2025-nx4`, `/cars/hyundai-tucson-hybrid-2024-tucson-hybrid-2025-nx4`
   - `/cars/byd-shark6-2025-present`, `/cars/byd-shark-6-2025-present`
   - `/cars/honda-city-gd-2003-2006`, `/cars/honda-hrv-2022-present`, `/cars/honda-hr-v-2022-present`, `/cars/kia-sorento-um-third-generation`, `/cars/toyota-prius-xw30-2009-2015`, `/cars/toyota-prius-xw20-2004-2009`, `/cars/toyota-corolla-axio-2014-2022`, `/cars/audi-a5-2014`, `/cars/1-genx120`
   - If a car genuinely no longer exists on the site, redirect to the nearest generation of the same model, else the make (`/cars?make=…` is not allowed — use `/cars`), never the homepage.
4. **Deleted products** (Appendix A): redirect each to, in order of preference: (a) its replacement product if one exists (same car, same part type), (b) the car hub page for its car, (c) its category page. Use the product's stored car/category if it still exists in the DB (soft-deleted), otherwise infer from the slug (`hyundai-tucson-2020-2024-…-front-splitter` → Tucson 2020–2024 car page). Store the decision in a `retiredProductRedirects` table/collection so it's editable in the admin.
5. **Non-car junk from the old Shopify store** (kitchenware, handbags, makeup: e.g. `/ceramic-dinner-plate-set-6pc`, `/evening-clutch-with-chain`, `/categories/cookware`, `/categories/makeup-pouches`, `/categories/kitchen-accessories`): return **410 Gone** (some already do — make all of them consistent). Same for `/.well-known/shopify/monorail/*`, `/sf_private_access_tokens`.
6. **Broken internal URLs that look like code bugs** — find and fix the source, don't just redirect:
   - `/[object` (something builds a URL from an object → `[object Object]`)
   - `/$`, `/*`, `/_next/*`, `/checkout*`, `/admin*`, `/wishlist*`, `/api/*` (likely robots-style patterns printed as links or absolute URLs in `llms.txt`, `ai.txt`, `/.well-known/ai.json` or similar; Google picked them up as URLs). Output patterns as plain text, not as URLs/hrefs.
   - `/upload/<id>.m3u8` (several) — video/HLS references that 404. Find where they're referenced (Featured media? product videos?) and fix or remove the references.
   - `/media/products/*.avif` URLs that 404 (e.g. `corolla-e140-led-rear-reflector-2-7b7f2b15af.avif`, `honda-civic-11th-gen-rs-style-trunk-spoiler-2022-present-2-f27dce8b0e.avif`, `devil-eye-led-rear-windshield-light-3-cbe56bbcb0.avif`) — find stale image references in sitemaps/JSON-LD/feeds.
   - `/shop?q={search_term_string}` — Google is crawling the literal SearchAction template. Harmless, but block it (1.3).
7. **Never redirect to a noindex page.** Example found live: `/hyundai-tucson-2020-2024-red-centre-front-splitter` → `/hyundai-tucson-2020-2024-carbon-look-batman-front-splitter`, which is `noindex, follow`. The resolver must check the target's indexability and fall back to the car hub or category.
8. Collapse chains: every legacy URL must reach its final URL in one hop.

**Acceptance:** the crawler shows 0 URLs from Appendices A, C, D and F returning 404 (except deliberate 410s), 0 chains longer than 1 hop, 0 loops, 0 redirects to non-200 or noindex targets.

### 1.2 Empty and retired categories (Soft 404s)
Search Console reports soft 404s for empty categories that return 200 with `noindex` (e.g. `/categories/dash-cameras`, `/categories/tissue-boxes`, `/categories/seat-covers`, `/categories/dashboard-perfumes`, `/categories/led-sill-plates`, `/categories/ashtrays`, `/categories/mirror-hangings`, `/categories/trunk-mats`, `/categories/all-purpose-cleaners`, `/categories/car-curtains`, `/categories/antennas`, `/categories/seat-belt-accessories`, `/categories/pressure-washers`, `/categories/mud-flaps`, `/categories/engine-cleaners`, `/categories/microfiber-accessories`; `/categories/security-gadgets` already returns 410).

Rule:
- A category with 0 live products **and** no products expected (owner says retired) → 301 to its parent category (or the closest live category), not 410, because these are car-related and may have backlinks.
- A category with 0 live products but expected to restock → keep 200 + `noindex, follow`, show related categories and best sellers on the page, and remove it from sitemaps and menus until it has products.
- Same logic for the noindexed categories in Appendix E (`/categories/bumper-protectors`, `/categories/air-compressors-inflators`, `/categories/jump-starters-booster-cables`, `/categories/car-organizers`, `/categories/car-polish-wax`, `/categories/power-inverters`, `/categories/windshield-glass-wash`).
- Add an admin indicator on Catalog > Categories: "0 live products → hidden from Google".

### 1.3 robots.txt
Keep everything currently there. Add:
```
Disallow: /*?search=
Disallow: /*&search=
Disallow: /*?q=
Disallow: /*&q=
Disallow: /cart/
```
Also render blog search and shop search result pages with `noindex, follow`. Keep `/llms.txt`, `/ai.txt`, `/feed/`, `/ai/catalog`, `/.well-known/` allowed. Add explicit allow groups for AI crawlers (they are allowed today via `*`, but explicit groups document intent and survive future `*` changes):
```
User-agent: GPTBot
User-agent: OAI-SearchBot
User-agent: ChatGPT-User
User-agent: ClaudeBot
User-agent: Claude-SearchBot
User-agent: PerplexityBot
User-agent: Google-Extended
User-agent: Bingbot
Allow: /
Disallow: /api/
Disallow: /account/
Disallow: /checkout/
Disallow: /cart/
Disallow: /admin/
```
(Repeat the shared disallows in each explicit group, because a crawler obeys only the most specific group that names it.)

### 1.4 Per-car variant products (the 196 "Discovered – currently not indexed")
Almost all are templated variants: `<car>-carbon-look-batman-front-splitter`, `…-rear-splitter-pair`, `…-side-skirts`, `…-black-side-skirts-4-piece-set`, `…-red-centre-front-splitter`, `…-smooth-black-front-splitter`, `…-cut-style-rear-bumper-splitter-pair`, `…-simple-rear-bumper-lip-pair`, `…-diamond-tread-side-steps`, `…-5d-zinc-leather-key-cover` (full list: Appendix B). Some are already `noindex, follow`, some are indexable. Make the policy consistent per Owner Decision D3:
- Add a field `indexPolicy: 'index' | 'noindex'` (default computed by D3 rules, overridable in the admin product form).
- `noindex` variants: `noindex, follow`, excluded from all sitemaps and `/feed/products.xml` (Merchant Center only gets canonical products), excluded from "Same style for other cars" link blocks (keep them reachable via the car page product grid), never a redirect target.
- `index` variants: must have unique copy. Generate per-variant content from real data only: exact car generation and years, which trims it fits, fitment notes from the car catalog, the universal base product's specs, installation method, delivery band (regular/bulky), and 2–3 variant-specific FAQs. Rewrite the meta description template (the current one is cut off mid-word, e.g. "…Universal access").
- Fix generation-label mismatches between a variant and its car hub (e.g. product H1 says "Swift 2022–2026" while the related block says "More for your Suzuki Swift (2025–Present)"). Write a check that compares product year ranges with their linked car generation.

### 1.5 Products, pricing and sitemaps
- 25 products have no price (Admin Website Check, e.g. `CC-R3-CIVIC-REBIRTH-SIDE-BLACK`, `CC-R3-CIVIC-REBORN-SIDE-BLACK`, `CC-R3-CIVIC-X-SIDE-BLACK`, `CC-R3-CIVIC-11TH-SIDE-BLACK`, `CC-R3-CIVIC-ES-SIDE-BLACK`, `CC-R3-COROLLA-E120-SIDE-BLACK`, `CC-R3-CITY-2021-SIDE-BLACK`, `CC-R3-CITY-GM-SIDE-BLACK`, `CC-R3-COROLLA-E140-SIDE-BLACK`, …). Until priced: `noindex`, no Offer in JSON-LD, excluded from sitemaps and feeds, "Price on WhatsApp" button instead of add-to-cart. Never output `price: 0`. **OWNER CHECK:** list them for the owner to price.
- Products with no category (4 per Website Check, plus anything showing as "Uncategorized" in sales): list them; propose a category for each from its name/car; apply after owner approval.
- Sitemaps must contain only URLs that return 200, are indexable, and are self-canonical. 859 products exist, sitemaps list 603 — produce a reconciliation report (live+indexable but missing from sitemap; in sitemap but not indexable).
- Add `<lastmod>` from the real `updatedAt` of each entity (already done for the index — confirm per URL).

### 1.6 Pagination (Owner Decision D5)
Listing pages `?page=N` (N ≥ 2) on `/shop`, `/categories/*`, `/cars/*`: `index, follow`, self-referencing canonical including `?page=N`, title suffix " – Page N", meta description suffix, no duplicate intro text (show the category intro only on page 1). Keep `?page=1` → 301 to the clean URL. Keep sort/filter parameters blocked/canonicalised as today.

### 1.7 HTTPS and host
`http://crazzycars.pk/` still had 114 impressions. Confirm `http://` and `www.` both 301 to `https://crazzycars.pk/` in one hop (check at the hosting/CDN level too). Report the finding.

---

## Phase 2 — Structured data (JSON-LD) to A+

### 2.1 One source of truth for business facts
Create a `getBusinessProfile()` server helper that reads Admin Settings > General (store name, phone, WhatsApp, email, address, geo, hours, GBP URL, review URL, sameAs, price range) and is used by **every** output: JSON-LD (all types), footer, contact page, `/llms.txt`, `/llms-full.txt`, `/ai/catalog`, `/feed/ai-catalog.json`, `/.well-known/ai.json`, order-tracking error text, emails. Remove every hard-coded phone number, address and social URL (grep for `3307767799`, `3284010007`, `+92`, `0330`, `0328`, `facebook.com`, `instagram.com`, `tiktok.com`, `linkedin.com`).
- Populate Settings "WhatsApp (digits)" with D2 and "sameAs URLs" with: Facebook, Instagram, TikTok, LinkedIn (the four already in schema), the GBP URL, and any YouTube channel the owner gives.
- Add `contactPoint` entries: `{ contactType: "customer service", telephone, availableLanguage: ["en","ur"], areaServed: "PK" }` and a WhatsApp one.

### 2.2 Organization / store entity
- One `AutoPartsStore` node with `@id: https://crazzycars.pk/#org`, emitted once per page; every other node references it by `@id` (Offer.seller, WebSite.publisher, BlogPosting.publisher, Product.brand where appropriate).
- Add `alternateName` entries for common misspellings: "CrazzyCars", "Crazzy Cars", "CrazzyCars.pk", "Crazy Cars PK" (but keep the description making clear it is the Gujranwala store — see GEO 6.2).
- Add `hasMap` (already present — keep), `areaServed: { "@type": "Country", "name": "Pakistan" }`, `knowsAbout` (car body kits, LED car lighting, carbon fiber interior trims, car accessories for Pakistani-market cars).
- **Do not** add `aggregateRating` to the Organization/LocalBusiness node from your own site reviews (Google ignores self-serving LocalBusiness ratings and it can trigger a manual action).

### 2.3 Product and Offer
- Keep everything present today (sku, mpn, brand, image, offers, category, additionalProperty, MerchantReturnPolicy, shippingDetails, priceValidUntil, validFrom).
- `brand`: today every product has `brand: CrazzyCars.pk`. If a product is genuinely made by a named manufacturer (confirm with the owner — never label a generic or replica part with a famous brand), use that brand. Unbranded and house-brand items keep CrazzyCars.pk. Products named "<Brand>-style" (e.g. Brembo-style caliper covers) are **not** that brand.
- `shippingDetails` on every offer that has a known rate (Rs 250 regular, Rs 500 bulky — read from the shipping rules in the DB, not hard-coded); for freight-collect body kits follow D6. Fix the 1 offer missing `transitTime` and the 1 missing `validFrom`.
- Add `isRelatedTo`/`isAccessoryOrSparePartFor` → a `Car` node (`@type: Car`, `name`, `brand`, `vehicleModelDate`/model years) for car-specific products. This is a strong fitment signal for Google and AI.
- `aggregateRating` and `review` **only** from real, approved, on-page reviews (Phase 7). If a product has 0 reviews, emit neither.
- Images: first image must be the real product photo (not an illustration/render). Add `image` as an array of 3 aspect ratios if the image pipeline supports it.
- Out-of-stock → `OutOfStock`, never removed from schema while the page is live.

### 2.4 Blog posts
- Emit **one** type: `BlogPosting` (remove the duplicate `Article` type).
- `author`: `Person` → the founder `@id` (`https://crazzycars.pk/founder#person`) unless the post has another real author.
- `datePublished`, `dateModified`, `image`, `publisher` (→ `#org`), `mainEntityOfPage`.
- Add `BreadcrumbList` (Home > Blog > Post).
- Add `FAQPage` when the post has an FAQ section — generated from the same data that renders the visible FAQ (never schema-only text).
- Show the author name (linked to `/founder`) and "Updated <date>" visibly at the top of each post.

### 2.5 Other pages
- `/faq`, `/shipping-policy`, `/returns-policy`, `/cash-on-delivery`, `/advance-payment`: `BreadcrumbList` + `FAQPage` (where Q&A exists) + `WebPage`.
- `/blogs`: `Blog` + `ItemList` of posts + `BreadcrumbList`.
- `/about`: `AboutPage`; `/contact`: `ContactPage`; `/founder`: keep `ProfilePage` + `Person`.
- City pages: `WebPage` + `BreadcrumbList` + `FAQPage`; do **not** fake a `LocalBusiness` in each city (the shop is only in Gujranwala).

### 2.6 Validation
- Add `scripts/seo/validate-jsonld.ts`: parse every JSON-LD block on every crawled URL; check required/recommended fields for Product, Offer, BreadcrumbList, FAQPage, BlogPosting, Organization per Google's documentation; fail CI on errors.
- Manually spot-check 10 representative URLs in Google's Rich Results Test and the Schema.org validator; record results in the final report.

**Acceptance:** 0 JSON-LD parse errors; 0 Product/Merchant errors; Merchant listing warnings reduced to only the documented D6 exception; one phone/WhatsApp pair everywhere.

---

## Phase 3 — On-page SEO to A+

### 3.1 Title and description templates (all ≤ 60 / ≤ 155 characters, unique site-wide)
- Product: `<Car> <Years> <Part> Price in Pakistan | CrazzyCars.pk` (drop the brand suffix when over 60 chars; never cut a word).
- Category: `<Category> Price in Pakistan – <2 key subtypes> | CrazzyCars.pk`.
- Car hub: `<Make Model Generation> (<years>) Accessories in Pakistan | Body Kits, Lights`.
- Blog: question-style or "<topic> in Pakistan (2026 Guide)".
- Paginated: append " – Page N".
- Description: benefit + price anchor ("from Rs X", from real min price) + fitment + "Cash on Delivery across Pakistan".
- Build a duplicate checker (titles and descriptions) into the crawler.

### 3.2 Specific page fixes
- Quick-CTR pages from Section 2: rewrite title and description to match the query and lead with price (e.g. "Honda City Body Kit Price in Pakistan – from Rs <real min> | COD"). Confirm the ranking page first.
- Homepage: keep H1 "Car Accessories in Pakistan – CrazzyCars.pk Gujranwala"; add a 250–400-word crawlable section below the fold: what the store sells, top car models served, COD and delivery facts (from settings), links to the top 8 car hubs and top 8 categories with descriptive anchor text ("Honda Civic X accessories", "car LED lights").
- `/shop`: remove the duplicate H2 that repeats the H1; add a short intro.
- `/blogs`: H1 → "Car Accessories Guides for Pakistan"; title → "Car Accessories Guides & Buying Tips for Pakistan | CrazzyCars.pk".
- `/sale`: H1 → "Car Accessories on Sale in Pakistan"; add 2–3 sentences of intro.
- Product pages: the first H2 repeats the product name — change it to "Product details" or remove it.
- Move "Returns & Wrong Item Policy" out of the blog index (it's a policy, keep its URL but exclude it from the blog listing and blog sitemap; link it from `/returns-policy`). Fix the redirect `/blogs/match-year-variant-order-car-accessories-online-pakistan` → it currently lands on the returns post; point it to a fitment guide (or restore the post).
- Images: alt text is already present everywhere — keep a check that enforces it; make alt text describe the car + part + view ("Honda Civic X carbon fiber gear panel trim installed, top view").

### 3.3 Internal linking
- Car hub pages: link to every indexable product for that car and to the 3–5 most relevant blog posts.
- Category pages: link to top car hubs for that category ("Side skirts for Honda Civic X", "…for Toyota Corolla").
- Product pages: breadcrumb (Home > Category > Product) plus a "Fits: <car hub>" link.
- Blog posts: every product or car mentioned is linked; every post links to at least 2 car hubs or categories.
- Add a "Popular car accessories" footer block (8–12 hub links). Keep the mega menu crawlable (server-rendered `<a href>`).
- Write `scripts/seo/orphans.ts`: indexable URLs with fewer than 2 internal links pointing at them → report.

### 3.4 Keyword variants people actually type
Use naturally in copy, FAQs and `alternateName`/synonym fields (never keyword-stuffed): rebirth/reborn (Civic generations), grande/altis/gli/xli (Corolla trims), e140/e170/x (Corolla generations), "bumper spliter", "stearing cover", "bodykit", "side skirting", "wing light", "devil eye light", "hud". Add a `searchSynonyms: string[]` field to products, categories and cars, used by on-site search and in one natural FAQ or "Also known as" line.

---

## Phase 4 — Performance (keep Core Web Vitals green while slimming pages)

- HTML weight: category pages are 340–390 KB of HTML (homepage ~400 KB) before images. Find what's duplicated in the RSC/flight payload (full product objects passed to client components, repeated JSON-LD data, large inline JSON). Pass only the fields client components need. Target: category/car pages < 200 KB HTML, product pages < 150 KB.
- Keep `loading="lazy"` on below-the-fold images, `fetchpriority="high"` on the LCP image, explicit width/height on all images.
- Add a Lighthouse CI (or `@lhci/cli`) budget on 5 representative URLs (home, category, car hub, product, blog post): LCP < 2.5 s, CLS < 0.1, INP < 200 ms (lab proxy: TBT < 200 ms), mobile Performance ≥ 90.

---

## Phase 5 — GEO: make AI assistants find, trust and recommend the store

### 5.1 Machine-readable files (already good — make them consistent and complete)
- Generate `/llms.txt`, `/llms-full.txt`, `/ai.txt`, `/.well-known/ai.json`, `/ai/catalog`, `/feed/ai-catalog.json` from the DB + `getBusinessProfile()` at request time (or on revalidation), never from hand-edited static files.
- `llms.txt` must include, in this order: one-sentence identity ("CrazzyCars.pk is an online car-accessories store based in Gujranwala, Pakistan — not related to 'Crazy Cars' businesses elsewhere"), store facts (founded, address, phone, WhatsApp, hours), delivery and payment rules (from DB), returns (7 days, defective/wrong item), key pages, car hubs with one-line summaries, categories with price ranges (min–max PKR from live products), top 30 products with price and fitment, top guides, and "last updated" date.
- Patterns such as `/admin*`, `/checkout*`, `/_next/*` must never be printed as URLs in these files (see 1.1 step 6).
- Add the `<link rel="alternate" type="text/markdown" href="/llms.txt">` hint in `<head>` of the homepage.

### 5.2 Brand disambiguation
- About page, footer, `llms.txt`, Organization `description`: always "CrazzyCars.pk (double z), Gujranwala, Pakistan".
- Add an "About the name" line on `/about`.

### 5.3 Bing and IndexNow
Bing's index powers Copilot and is widely used by AI search tools.
- Implement IndexNow: host the key file at `/<key>.txt`, and ping `https://api.indexnow.org/indexnow` (batch) whenever a product, category, car page, blog post or page is created, updated, unpublished or redirected. Store the key in environment config.
- Add a Settings > SEO field for the Bing Webmaster Tools verification meta (`msvalidate.01`) and render it on the homepage. **OWNER CHECK:** owner verifies the site in Bing Webmaster Tools and submits `/sitemap.xml`.

### 5.4 Citable original data
Build `/insights/car-accessories-pakistan-<year>` (and a yearly regeneration job) from **aggregated, anonymised** order data only: top 10 car models by orders, top 10 product types, share of orders by province/city (top cities only, no addresses, no names), average order value band, COD share, most popular months/days. Each figure states the period and sample size. Add `Dataset` JSON-LD. Link it from the homepage footer, `/about` and `llms.txt`. **OWNER CHECK:** owner approves which figures may be published.

### 5.5 Comparison and answer content (feeds both GEO and AEO)
Create (as drafts in the Blog manager, Phase 6) pages that compare things directly with HTML tables:
- 7D vs 9D vs TPE floor mats (existing post — add a table: material, price range from live products, durability, cleaning, fit).
- ABS vs fibreglass body kits (price, fit, repairability, weight, paint).
- LED vs halogen vs HID headlight bulbs (brightness, life, CANbus, legality note).
- Carbon fiber vs carbon-look trims.
- Honda City vs Toyota Yaris accessories (existing post — add a table).

### 5.6 Off-site presence (not code — produce a kit for the owner)
Write `docs/seo/OUTREACH_KIT.md` with: a list of target types (PakWheels forum build threads, Pakistani auto YouTube/TikTok creators, car clubs on Facebook, local business directories, Gujranwala/Punjab business listings, auto news sites accepting store stories), a short honest pitch template, a product-seeding offer template, and a tracking table. Do not contact anyone.

---

## Phase 6 — Content system and content (AEO + on-page)

### 6.1 Admin content fields (build these first)
- **Car hub** (Car catalog): `intro` (rich text, 150–250 words, shown above the grid), `buyingGuide` (rich text, 300–600 words, shown below the grid), `faqs[]` (question/answer), `variantsFit` (text: which trims/variants), `popularUpgrades` (product refs).
- **Category**: `intro` (page 1 only, above grid), `bottomContent` (below grid), `faqs[]` (already exists — keep), `priceRangeAuto` (computed min–max from live products).
- **Blog post**: `answerSummary` (2–3 sentences, rendered at the very top in a highlighted box, used in meta description fallback and llms.txt), `author` (ref), `updatedAt` visible, `faqs[]` → FAQPage, `comparisonTables[]` (simple table editor), `relatedCars[]`, `relatedCategories[]`.
- **Product**: `installSteps[]` (numbered steps + optional image; rendered as an "How to install" section), `whatsInTheBox[]`, `fitmentNotes`, `searchSynonyms[]`.
- **Delivery answer block** on every product: computed from the shipping rules — "Delivery: Rs 250 (Rs 500 for bulky items), 2–5 working days across Pakistan; Cash on Delivery with a Rs 300 / 600 / 1,000 booking advance by order value; 4% off if you pay in full." Read every number from the DB/settings.

### 6.2 Content drafts (Claude Code writes drafts; the owner approves)
All drafts are saved as **drafts** in the admin, never auto-published. Use only facts from the DB (products, prices, fitment, car catalog, shipping rules) and from this file. Where a fact is needed but unknown, write `[[OWNER: …]]`.
1. Car hub `intro` + `buyingGuide` + 5 FAQs for the top 15 car hubs by sessions/orders (at minimum: Toyota Corolla E170 2014–2026, Corolla E140 2009–2014, Honda Civic X 2016–2021, Civic 11th gen, Civic Reborn, Civic Rebirth, Honda City 2021–present, City 2009–2020, Suzuki Alto 2020–present, Suzuki Swift, Toyota Yaris 2020–present, Toyota Aqua, Haval H6, Changan Oshan X7, Deepal S05).
2. Category `intro` + `bottomContent` + FAQs for: LED & Lighting, Interior Lights, LED Indicator Lights, LED Headlights & Bulbs, Splitters & Side Skirts, Spoilers & Diffusers, Body Kits & Extensions, Side Mirror Covers, Quarter Window Louvers, Steering Wheel Covers, Floor Mats, Carbon Fiber, Multimedia Steering Controls, Gadgets.
3. Expand 5 existing guides to 1,200–1,800 words with an `answerSummary`, a price table (from live prices), a fitment table and 5 FAQs: best body kit styles for Corolla; Honda Civic accessories guide (every generation); Honda City 2021 modification cost; 7D vs 9D vs TPE floor mats; front splitters & side skirts buying guide.
4. New guides targeting current queries: "Heads-up display (HUD) for cars in Pakistan: price, types and how to install"; "Devil eye / car eyes LED lights: price and legality in Pakistan"; "Ambient lighting for cars in Pakistan: price and installation"; "Car side mirror covers: carbon, Batman style and LED"; "Brembo-style brake caliper covers: do they fit and are they safe?".
5. AEO formatting rules for every post and hub: first 2 sentences directly answer the main question with a number (price range in PKR, time, count); H2s phrased as the questions people ask; one table per post minimum; short paragraphs (≤ 3 sentences); a "Quick answer" box; FAQ section with 4–6 Q&As; internal links to products and hubs; author + updated date.

### 6.3 City pages (Owner Decision D4)
Replace templated copy with data-driven blocks per city: orders delivered to that city in the last 90 days (rounded, e.g. "40+"), typical delivery time to that city (from courier data if available, else the band), courier used, booking advance rules, top 5 products ordered from that city, 2–3 real reviews from customers in that city (once Phase 7 produces them), and a short FAQ. Target 500+ words of genuinely different content per city. If the data for a city is too thin (fewer than 10 orders), set the page to `noindex` and link to the general delivery page instead.

---

## Phase 7 — Reviews and trust (biggest single gap)

Build a compliant review system. Never fabricate, never gate (asking only happy customers), never pay for positive reviews.

1. **Review request link per delivered order:** a signed, single-use token URL `https://crazzycars.pk/review/<token>` that shows the ordered products, a 1–5 star rating per product, a text field, optional photo upload (of the part fitted on the car), name display preference (first name + city initial), and a final step with a button to the Google review link (`https://g.page/r/CYWo8sid7vn5EBM/review`, read from settings).
2. **Admin > Reviews > "Ask on WhatsApp":** for each delivered order, a button that opens `https://wa.me/<customer phone in 92… format>?text=<urlencoded message>` with a pre-filled, editable message (Urdu-English mix is fine; let the owner edit the template in Settings > WhatsApp). Mark the order "asked" when clicked. Add a bulk queue view: "108 delivered orders not yet asked" → one click each. Do not auto-send.
3. Tracking: asked → link opened → review submitted → approved, shown on the Reviews dashboard (the funnel exists; make "Opened" work by logging token visits).
4. Email requests (existing) keep working; add the same token link.
5. Moderation: approve/reject in admin; approved reviews render on the product page with "Verified buyer" and date; photos in a gallery.
6. Structured data: `review` (up to 5 latest) and `aggregateRating` on Product only when ≥ 1 approved review; values computed from approved reviews only. Wire into the existing "Update star ratings" button and recompute on approval.
7. Show a site-wide trust strip: Google rating and count pulled from settings (owner updates the number manually, or via the Google Business Profile API if credentials are provided — do not scrape Google).
8. Respond-to-reviews helper: on the admin review card, a suggested reply that mentions the product and car (owner edits and posts).

**Acceptance:** owner can ask all 108 un-asked customers in under 20 minutes; a submitted review appears (after approval) on the product page and in its JSON-LD within one revalidation.

---

## Phase 8 — Analytics and measurement

1. **GA4 purchase event** (`G-T3DNF7S7CQ`): fire exactly once per order on the confirmation page for every payment path (COD with advance, full prepaid, bank transfer, body-kit prepaid), with `transaction_id` = order number (e.g. `ORD-2026-00816`), `value` = order total in PKR (number), `currency: "PKR"`, `shipping`, `coupon`, and `items[]` (`item_id` = SKU, `item_name`, `item_category`, `item_variant` = car, `price`, `quantity`). Guard against double-firing on refresh (store fired IDs in sessionStorage + check server-side flag).
2. Add a server-side fallback using the GA4 Measurement Protocol for orders created without the browser confirmation page (e.g. admin "New sale" / WhatsApp orders), flagged as `order_source: "admin"` so they can be filtered. **OWNER CHECK:** needs a Measurement Protocol API secret from the owner.
3. Other ecommerce events: `view_item`, `view_item_list`, `select_item`, `add_to_cart`, `begin_checkout`, `add_shipping_info`, `add_payment_info` with the same item schema. Plus `whatsapp_click`, `review_submitted`, `search` (with `search_term`).
4. Write `docs/seo/GA4_SETUP.md` with the manual steps for the owner: set the property currency to PKR, mark `purchase` as the key event (and un-mark noisy ones), link Search Console in GA4 Admin > Product links, create a saved exploration "AI Assistant sessions by landing page and source".
5. Add a reconciliation script `scripts/analytics/reconcile.ts` that compares DB order totals per day with GA4 (if the GA4 Data API credentials are provided) and prints the gap.
6. Do **not** touch the Meta Conversions API token (out of scope).

---

## Phase 9 — Admin "Website Check" becomes an SEO monitor

Extend the existing Admin > Website Check (it already checks pages, photos, prices, stock, coupons, delivery, tracking, Meta Pixel and GA) with an **SEO** section that runs the Phase 10 checks against production and shows pass/fail with links:
- non-200 URLs in sitemaps; redirect chains; redirects to noindex; 404s hit in the last 7 days (log 404s server-side with referrer);
- duplicate/missing titles and descriptions; missing/multiple H1;
- JSON-LD errors; products with price 0; products without category; Offers without shippingDetails;
- phone/WhatsApp mismatch between settings and every generated file;
- llms.txt age; IndexNow last ping status;
- reviews funnel numbers.

---

## Phase 10 — Automated SEO test suite (CI)

Add `npm run seo:check` (and run it in CI on every PR against a preview URL):
1. Crawl all sitemap URLs: 100% return 200, indexable, self-canonical, one H1, title 30–60 chars, description 70–160 chars, no duplicates.
2. Redirect test: every URL in Appendices A, C, D, F (and a fixture of legacy patterns) → expected status (301 single hop to a 200 indexable target, or 410).
3. robots.txt contains the required lines; disallowed paths really are disallowed; `/llms.txt` etc. are allowed.
4. JSON-LD validation (2.6).
5. Business facts consistency: phone/WhatsApp/address identical across settings, JSON-LD, footer, llms.txt, ai catalog.
6. Lighthouse budgets (Phase 4).
7. No page renders `[object Object]`, `undefined`, `NaN`, `Rs 0`, or `{search_term_string}` in hrefs or visible text.

---

## Phase 11 — Final report and handover

Produce `reports/seo/FINAL_REPORT.md` with:
1. What changed (by phase, with commit hashes).
2. Before/after crawler summary (baseline vs final).
3. Owner decisions used (D1–D6) and their values.
4. Every `[[OWNER: …]]` placeholder and TODO left in drafts.
5. **Owner manual checklist** (things only the owner can do):
   - Search Console > Pages: open each reason (Not found 404, Soft 404, Redirect error, Page with redirect) and click **Validate fix**.
   - Search Console > Sitemaps: resubmit `/sitemap.xml`.
   - URL Inspection > Request indexing for: homepage, `/shop`, top 15 car hubs, top 10 categories, `/founder`, the 5 expanded guides.
   - GA4: set currency to PKR; key events; link Search Console (see `docs/seo/GA4_SETUP.md`).
   - Bing Webmaster Tools: verify, submit sitemap, confirm IndexNow is received.
   - Google Business Profile: confirm phone matches D1, hours Mon–Sat 11:00–21:00, add 20+ photos of real installs, add products, post weekly; reply to every review.
   - Start the WhatsApp review drive (Admin > Reviews > Ask on WhatsApp).
   - Approve and publish content drafts.
   - Outreach kit (`docs/seo/OUTREACH_KIT.md`).
6. A 90-day measurement plan: monthly check of organic clicks, positions for the head terms in Section 2, Not found/Discovered counts, review count (target: 50+ product reviews and 30+ Google reviews in 90 days), AI Assistant sessions, organic revenue in GA4 vs admin.

---

## "A+" definition of done

| Area | A+ means |
| --- | --- |
| Technical | 0 unintended 404s from known URLs; 0 redirect chains/loops; 0 redirects to noindex; sitemaps 100% 200 + indexable + canonical; robots blocks search/filter crawl traps; pagination handled per D5; CWV green |
| On-page | Unique titles/descriptions within length on 100% of indexable URLs; one descriptive H1 each; no duplicate H1/H2; descriptive internal anchors; no orphan indexable pages |
| Structured data | 0 errors; Product/Offer complete (except documented D6); BlogPosting + Breadcrumb + FAQ on posts; one consistent Organization entity; ratings only from real reviews |
| Content | Top 15 car hubs and 14 key categories have intro + guide + FAQs; 5 guides expanded with tables; 5 new guides; city pages localised or noindexed |
| GEO | One consistent NAP everywhere; llms/AI files auto-generated and complete; brand disambiguation; IndexNow + Bing; original data page; outreach kit delivered |
| AEO | Every guide opens with a direct answer; question-style H2s; tables; FAQ schema mirrors visible FAQs; install steps on DIY products; delivery/COD answer on every product |
| Local & trust | WhatsApp review flow live; reviews render with schema; GBP linked in sameAs; trust strip |
| Analytics | GA4 purchase revenue within ±5% of admin for the same days; full ecommerce events; setup doc delivered |

---

## Appendix A — URLs Search Console reports as "Not found (404)" (plain URLs only)

Exported 19 Dec 2026. Query-string variants (mostly `?page=N`) are not listed; handle them by pattern. Some of these already redirect correctly today — the crawler decides; your job is to make every one of them end in a correct 301 or a deliberate 410.

```
/honda-civic-rebirth-2012-2015-carbon-steering-multimedia-button-trims
/hyundai-tucson-2020-2024-white-centre-front-splitter
/blogs/match-year-variant-order-car-accessories-online-pakistan
/cars/honda-brv-2017-present
/hyundai-elantra-hybrid-2025-present-black-side-skirts-4-piece-set
/hyundai-tucson-2020-2024-finned-black-front-splitter
/honda-civic-x-2016-2021-carbon-fiber-tweeter-speaker-covers
/cars/honda-city-gd-2003-2006
/toyota-fortuner-diamond-tread-side-steps
/*
/hyundai-tucson-2020-2024-red-centre-front-splitter
/hyundai-sonata-2020-2024-smooth-black-front-splitter
/honda-civic-rebirth-2012-2015-carbon-fiber-steering-trim-kit
/hyundai-sonata-2020-2024-winged-finned-front-splitter
/hyundai-elantra-2016-2020-white-centre-front-splitter
/hyundai-sonata-2020-2024-red-line-side-skirts-4-piece-set
/hyundai-elantra-2016-2020-black-side-skirts-4-piece-set
/products/honda-civic-reborn-2007-2011-forged-carbon-gear-knob-cover-crazzycars-pk
/honda-civic-reborn-2007-2011-forged-carbon-gear-knob-cover-crazzycars-pk
/honda-civic-x-2016-2021-carbon-fiber-center-console-climate-panel-trim
/categories/vanity-organizer-bags
/checkout*
/admin*
/cars/hyundai-tucson-hybrid-2025-present
/cars/kia-sorento-um-third-generation
/cars/hyundai-elantra-ad-2016-2020
/hyundai-sonata-n-line-cut-style-rear-bumper-splitter-pair
/hyundai-elantra-hybrid-2025-present-simple-rear-bumper-lip-pair
/categories/travel-toiletry-bags
/glass-spice-jars-rack
/quilted-makeup-pouch-rose
/blogs/honda-civic-11th-gen-carbon-fiber-interior-kit-pakistan-guide
/toyota-corolla-2014-2026-side-mirror-neon-style-indicator
/mini-cosmetic-bag-mirror
/blogs/honda-city-2021-2026-carbon-interior-upgrades-pakistan
/blogs/key-covers-key-chains-match-buttons-pakistan
/toyota-corolla-2014-2026-carbon-interior-combo
/honda-civic-reborn-2006-2012-carbon-interior-combo
/airtight-food-storage-5pc
/blogs/car-accessories-returns-wrong-item-pakistan-crazzycars
/products/batman-style-side-mirror-cover-toyota-corolla-e170-yaris-aqua-vitz-crazzycars-pk
/batman-style-side-mirror-cover-toyota-corolla-e170-yaris-aqua-vitz-crazzycars-pk
/categories/cookware
/stainless-saucepan-set
/wooden-serving-tray
/collections/multimedia-steering-controls.atom
/silicone-kitchen-utensil-set
/non-stick-frying-pan-28cm
/categories/beauty-bags
/vegetable-chopper-container
/categories/makeup-pouches
/categories/cutlery-gadgets
/toyota-corolla-2017-2020-led-side-mirror-sequential-indicator-pair-crazzycars-pk
/categories/head-lights
/categories/kitchen-accessories
/categories/fancy-air-fresheners
/collections/toyota-vitz-accessories-shop-online-crazzycars-pk
/blogs/news/top-5-car-modifications-under-pkr-5000-in-pakistan-2024
/blogs/news/best-car-accessories-for-haval-h6-in-pakistan-2024
/blogs/news/best-car-accessories-for-toyota-corolla-e140-2009-2013-in-pakistan
/blogs/news/best-car-accessories-for-honda-city-in-pakistan-2024
/evening-clutch-with-chain
/honda-civic-11th-gen-2022-2026-carbon-center-console-ac-vent-cover
/blogs/news/best-car-accessories-for-hyundai-elantra-in-pakistan-2024
/ceramic-dinner-plate-set-6pc
/cars/toyota-prado-j150-2009-2023
/$
/media/products/corolla-e140-led-rear-reflector-2-7b7f2b15af.avif
/honda-civic-11th-gen-2022-2026-carbon-dashboard-air-vent-trim-cover
/[object
/blogs/news/carbon-fiber-car-accessories-in-pakistan-complete-buyers-guide
/cars/byd-shark6-2025-present
/categories/mobile-holders-chargers
/cars/toyota-prius-xw30-2009-2015
/categories/polisher-machines-buffers
/products/toyota-corolla-grande-2014-2018-carbon-fiber-steering-wheel-paddle-shifters-pair-crazzycars-pk
/cars/audi-a5-2014
/cars/hyundai-tucson-hybrid-2020-elantra-hybrid-2025-nx4
/cars/honda-hrv-2022-present
/categories/wheel-tyre-care
/cars/hyundai-tucson-hybrid-2024-tucson-hybrid-2025-nx4
/mini-crossbody-handbag-tan
/categories/back-neck-care
/categories/dining-serveware
/toyota-corolla-grande-2014-2018-carbon-fiber-steering-wheel-paddle-shifters-pair-crazzycars-pk
/categories/android-lcd-panels
/categories/mini-handbags
/categories/scratch-swirl-restore
/canbus-bright-led-indicator-bulbs-2-pcs-crazzycars-pk
/cars/changan-oshan-x7-2022-present
/cars/honda-hr-v-2022-present
/cars/tucson-hybrid-2025-nx4
/cars/chery-tiggo-8-pro-2022-present
/media/products/honda-civic-11th-gen-rs-style-trunk-spoiler-2022-present-2-f27dce8b0e.avif
/media/products/devil-eye-led-rear-windshield-light-3-cbe56bbcb0.avif
/cars/toyota-prius-xw20-2004-2009
/cars/honda-br-v-2017-present
/hanging-toiletry-bag-waterproof
/categories/storage-containers
/pages/about-us-crazzycars-pk
/desktop-makeup-storage-caddy
/vanity-organizer-drawers
/clear-tsa-travel-pouch-set
/categories/door-mouldings
/blogs/news/car-accessories-with-cash-on-delivery-in-pakistan-crazzycars-pk
/blogs/news/best-honda-city-accessories-in-pakistan-complete-upgrade-guide
/pages/why-crazzycars-pk
/cars/elantra-2020-2024-cn7
/categories/exterior-chrome-trim
/categories/wind-deflectors
/categories/fuel-tank-covers
/categories/interior-chrome-trim
/categories/roof-racks-rails
/toyota-corolla-airflow-ambient-led-ac-vent-trims-plug-and-play-crazzycars-pk
/blogs/news/funny-led-gesture-light-viral-pakistan-2026
/batman-style-side-mirror-cover-toyota-aqua-2012-present-crazzycars-pk
/toyota-corolla-2015-2024-front-spike-splitter-canard-3pcs-crazzycars-pk
/blogs/news/toyota-corolla-steering-monogram-trending-pakistan-2026
/honda-civic-2022-2024-yofer-style-body-kit-4pcs-abs-crazzycars-pk
/products/honda-civic-2022-2024-front-spike-splitter-canard-3pcs-abs-crazzycars-pk
/products/toyota-corolla-trd-style-front-grille-gloss-black-abs-crazzycars-pk
/cars/sonata-2020-2024-dn8
/products/honda-civic-x-2016-2021-carbon-fiber-gear-shift-lever-knob-cover-trim-3pc-crazzycars-pk
/products/honda-civic-reborn-2006-2011-carbon-gear-shift-panel-cover-crazzycars-pk
/products/honda-vezel-2013-2018-complete-body-kit-crazzycars-pk
/products/toyota-corolla-x-2017-2020-front-bumper-replacement-crazzycars-pk
/universal-carbon-fiber-steering-wheel-cover-trims-anti-slip-2pcs-crazzycars-pk
/products/honda-civic-x-2016-2021-carbon-fiber-armrest-box-cover-3pcs-center-console-panel-trim-crazzycars-pk
/products/honda-civic-11th-gen-2022-2024-carbon-fiber-center-console-gear-box-panel-crazzycars-pk
/products/bright-led-indicator-bulbs-2-pcs-crazzycars-pk
/cars/hyundai-elantra-hybrid-2025-present-cn7-facelift
/products/toyota-corolla-2014-2023-interior-door-handle-carbon-fiber-trims-8pcs-crazzycars-pk
/toyota-corolla-2014-2023-interior-door-handle-carbon-fiber-trims-8pcs-crazzycars-pk
/products/suzuki-alto-multimedia-steering-control-buttons-with-spiral-cable-glossy-black-crazzycars-pk
/products/toyota-corolla-2018-2021-body-kit-d1-crazzycars-pk
/products/honda-civic-2022-2024-yofer-style-body-kit-4pcs-fibreglass-crazzycars-pk
/products/honda-civic-2022-2024-yofer-style-body-kit-4pcs-abs-crazzycars-pk
/blogs/news/honda-civic-accessories-price-pakistan-2024
/products/honda-city-2015-2021-modulo-style-body-kit-d1-crazzycars-pk
/products/honda-civic-x-2016-2021-carbon-fiber-ac-vent-trims-crazzycars-pk
/products/universal-rear-bumper-diffuser-carbon-fiber-d2-style-2pcs-crazzycars-pk
/blogs/news/follow-crazzycars-pk-on-tiktok-instagram-and-facebook
/products/toyota-corolla-2012-2014-complete-body-kit-d1-crazzycars-pk
/products/batman-style-side-mirror-cover-toyota-aqua-2012-present-crazzycars-pk
/reverse-bright-light-bulb-24-smd-led-w16w-t15-crazzycars-pk
/products/honda-city-2021-2025-drive-68-style-body-kit-fibreglass-crazzycars-pk
/cars/1-genx120
/products/suzuki-alto-660cc-lava-style-smoke-tail-lights-rear-lamps-pair-crazzycars-pk
/blogs/news/best-car-accessories-for-honda-civic-2022-in-pakistan
/products/universal-car-anti-rust-door-lock-cover-premium-protection-cap-crazzycars-pk
/products/toyota-corolla-gli-xli-2009-2014-multimedia-steering-wheel-audio-control-buttons-crazzycars-pk
/products/toyota-corolla-airflow-ambient-led-ac-vent-trims-plug-and-play-crazzycars-pk
/products/universal-carbon-fiber-steering-wheel-cover-trims-anti-slip-2pcs-crazzycars-pk
/products/reverse-bright-light-bulb-24-smd-led-w16w-t15-crazzycars-pk
/products/suzuki-alto-2018-2023-multimedia-steering-wheel-audio-control-buttons-panel-crazzycars-pk
/cars/hyundai-elantra-2020-2024-2020-elantra-2020-2024-cn7
/cars/hyundai-sonata-2020-sonata-2020-2024-dn8
/products/toyota-yaris-2020-2021-complete-body-kit-crazzycars-pk
/blogs/news/best-suzuki-alto-accessories-in-pakistan-complete-upgrade-guide
/products/honda-civic-x-2017-2024-carbon-fiber-cup-holder-trim-crazzycars-pk
/blogs/news/best-car-accessories-online-pakistan-2026-complete-guide
/products/toyota-corolla-2022-2024-sports-body-kit-crazzycars-pk
/products/suzuki-alto-660cc-lava-style-smoke-tail-lights-rear-lamps-pair-crazzycars-pk/
/blogs/news/multimedia-steering-wheel-buttons-price-pakistan-2026
/cars/suzuki-wagon-r-2014-present
/products/toyota-aqua-2022-2024-sportline-front-splitter-canards-red-black-crazzycars-pk
/blogs/news/car-accessories-online-shopping-pakistan-cash-on-delivery
/blogs/news/body-kit-price-pakistan-2026-honda-civic-toyota-corolla
/products/toyota-corolla-2017-2020-led-side-mirror-sequential-indicator-pair-crazzycars-pk
/blogs/news/how-to-install-batman-style-side-mirror-covers-step-by-step-guide
/cars/byd-shark-6-2025-present
/blogs/news/how-to-choose-the-right-car-spoiler-in-pakistan-complete-guide
/blogs/news/best-car-accessories-for-suzuki-swift-2025-in-pakistan
/cars/byd-atto-3-2025-present
/categories/phone-holders
/categories/car-lighting
/categories/car-care
/blogs/news/brembo-caliper-covers-pakistan-review-2026
/categories/steering-covers
/categories/led-lights
/products/toyota-carbon-fiber-steering-monogram-logo-emblem
```
Plus, by pattern: `/upload/*.m3u8` (several URLs), `/_next/static/media/*.woff2` (old font hashes — ignore), and ~65 query-string URLs (paginated `?page=N` of `/shop`, `/products`, `/collections/*`, `/categories/*`).

## Appendix B — "Discovered – currently not indexed" (196)

```
/byd-5d-zinc-leather-key-cover
/car-accessories-multan
/car-accessories-peshawar
/car-accessories-sialkot
/carbon-look-batman-rear-splitter-pair
/cars/haval-jolion-hev-2024-present
/cars/jaecoo-j5-hev-premium-2026
/cars/jetour-t1-2024-present
/cars/jetour-t2-2024-present
/changan-alsvin-5d-zinc-leather-key-cover
/changan-oshan-x7-5d-zinc-leather-key-cover
/changan-oshan-x7-diamond-tread-side-steps
/chery-tiggo-9-batman-side-mirror-covers
/civic-es-arched-spoiler
/civic-es-low-spoiler-brake-lens
/civic-es-smooth-body-kit
/civic-x-three-piece-roof-spoiler
/corolla-e140-finned-rear-diffuser
/deepal-s05-reev-max-2025-2026-black-side-skirts-4-piece-set
/deepal-s05-reev-max-2025-2026-cut-style-rear-bumper-splitter-pair
/deepal-s05-reev-max-2025-2026-red-line-side-skirts-4-piece-set
/deepal-s05-reev-max-2025-2026-smooth-black-front-splitter
/diamond-tread-suv-side-steps
/founder
/haval-h6-2025-2026-carbon-look-batman-front-splitter
/haval-h6-2025-2026-carbon-look-batman-rear-splitter-pair
/haval-h6-2025-2026-carbon-look-side-skirts
/haval-h6-5d-zinc-leather-key-cover
/haval-h6-diamond-tread-side-steps
/haval-h6-facelift-diamond-tread-side-steps
/haval-h6-hev-facelift-2025-2026-black-side-skirts-4-piece-set
/haval-h6-hev-facelift-2025-2026-cut-style-rear-bumper-splitter-pair
/haval-h6-hev-facelift-2025-2026-red-centre-front-splitter
/haval-h6-hev-facelift-2025-2026-simple-rear-bumper-lip-pair
/haval-h6-hev-facelift-2025-2026-smooth-black-front-splitter
/haval-jolion-2024-2026-carbon-look-batman-rear-splitter-pair
/haval-jolion-2024-2026-carbon-look-side-skirts
/haval-jolion-hev-2024-2026-black-side-skirts-4-piece-set
/haval-jolion-hev-2024-2026-cut-style-rear-bumper-splitter-pair
/haval-jolion-hev-2024-2026-red-centre-front-splitter
/haval-jolion-hev-2024-2026-smooth-black-front-splitter
/honda-city-2021-2026-carbon-look-batman-front-splitter
/honda-city-2021-2026-carbon-look-batman-rear-splitter-pair
/honda-city-2021-2026-carbon-look-side-skirts
/honda-city-2021-2026-cut-style-rear-bumper-splitter-pair
/honda-city-2021-2026-red-centre-front-splitter
/honda-city-2021-2026-simple-rear-bumper-lip-pair
/honda-city-gd-2003-2006-carbon-look-batman-rear-splitter-pair
/honda-city-gd-2003-2006-carbon-look-side-skirts
/honda-city-gd-facelift-2006-2009-carbon-look-batman-rear-splitter-pair
/honda-city-gd-facelift-2006-2009-carbon-look-side-skirts
/honda-city-gm-2009-2020-carbon-look-batman-front-splitter
/honda-city-gm-2009-2020-carbon-look-batman-rear-splitter-pair
/honda-city-gm-2009-2020-cut-style-rear-bumper-splitter-pair
/honda-city-gm-2009-2020-simple-rear-bumper-lip-pair
/honda-city-gm-2009-2020-smooth-black-front-splitter
/honda-city-new-5d-zinc-leather-key-cover
/honda-city-sx8-1997-2000-carbon-look-batman-front-splitter
/honda-city-sx8-1997-2000-carbon-look-batman-rear-splitter-pair
/honda-city-sx8-1997-2000-carbon-look-side-skirts
/honda-city-sx8-facelift-2000-2003-carbon-look-batman-rear-splitter-pair
/honda-city-sx8-facelift-2000-2003-carbon-look-side-skirts
/honda-civic-11th-gen-2022-present-carbon-look-batman-rear-splitter-pair
/honda-civic-11th-gen-2022-present-carbon-look-side-skirts
/honda-civic-11th-gen-amber-mirror-led-indicators
/honda-civic-6th-gen-1996-2000-carbon-look-batman-front-splitter
/honda-civic-6th-gen-1996-2000-carbon-look-batman-rear-splitter-pair
/honda-civic-6th-gen-1996-2000-carbon-look-side-skirts
/honda-civic-eg-1994-1995-carbon-look-batman-front-splitter
/honda-civic-eg-1994-1995-carbon-look-batman-rear-splitter-pair
/honda-civic-eg-1994-1995-carbon-look-side-skirts
/honda-civic-es-2001-2005-black-side-skirts-4-piece-set
/honda-civic-es-2001-2005-carbon-look-batman-front-splitter
/honda-civic-es-2001-2005-carbon-look-side-skirts
/honda-civic-es-2001-2005-red-centre-front-splitter
/honda-civic-es-2001-2005-simple-rear-bumper-lip-pair
/honda-civic-rebirth-2012-2016-carbon-look-batman-front-splitter
/honda-civic-rebirth-2012-2016-carbon-look-side-skirts
/honda-civic-reborn-2006-2012-carbon-look-batman-rear-splitter-pair
/honda-civic-reborn-2006-2012-carbon-look-side-skirts
/honda-civic-reborn-2006-2012-red-centre-front-splitter
/honda-civic-reborn-2006-2012-red-line-side-skirts-4pcs
/honda-civic-x-2016-2021-black-side-skirts-4pcs
/honda-civic-x-2016-2021-carbon-look-batman-rear-splitter-pair
/honda-civic-x-2016-2021-carbon-look-side-skirts
/honda-civic-x-2016-2021-simple-rear-bumper-lip-pair
/honda-civic-x-5d-zinc-leather-key-cover
/honda-civic-x-amber-led-mirror-indicator-housings
/honda-fit-2013-2017-cut-style-rear-bumper-splitter-pair
/honda-fit-2013-2017-red-centre-front-splitter
/honda-fit-2013-2017-smooth-black-front-splitter
/honda-vezel-br-v-5d-zinc-leather-key-cover
/honda-vezel-ru-2013-2018-black-side-skirts-4-piece-set
/honda-vezel-ru-2013-2018-carbon-look-batman-front-splitter
/honda-vezel-ru-2013-2018-carbon-look-batman-rear-splitter-pair
/honda-vezel-ru-2013-2018-red-line-side-skirts-4-piece-set
/honda-vezel-ru-2013-2018-simple-rear-bumper-lip-pair
/honda-vezel-ru-2013-2018-smooth-black-front-splitter
/hyundai-elantra-2016-2020-carbon-look-batman-front-splitter
/hyundai-elantra-hybrid-2025-present-carbon-look-batman-rear-splitter-pair
/hyundai-elantra-hybrid-2025-present-carbon-look-side-skirts
/hyundai-santa-fe-hybrid-tm-facelift-carbon-look-batman-front-splitter
/hyundai-santa-fe-hybrid-tm-facelift-carbon-look-batman-rear-splitter-pair
/hyundai-santa-fe-hybrid-tm-facelift-carbon-look-side-skirts
/hyundai-santa-fe-hybrid-tm-facelift-smooth-black-front-splitter
/hyundai-santa-fe-hybrid-tm-facelift-white-centre-front-splitter
/hyundai-sonata-2020-2024-carbon-look-batman-rear-splitter-pair
/hyundai-sonata-dn8-facelift-carbon-look-batman-rear-splitter-pair
/hyundai-sonata-old-5d-zinc-leather-key-cover
/hyundai-tucson-2020-2024-carbon-look-batman-front-splitter
/hyundai-tucson-hybrid-2025-present-carbon-look-batman-front-splitter
/hyundai-tucson-hybrid-2025-present-carbon-look-side-skirts
/hyundai-tucson-hybrid-diamond-tread-side-steps
/hyundai-tucson-old-5d-zinc-leather-key-cover
/jaecoo-j5-5d-zinc-leather-key-cover
/jaecoo-j5-hev-premium-2026-black-side-skirts-4-piece-set
/jaecoo-j5-hev-premium-2026-simple-rear-bumper-lip-pair
/jaecoo-j5-hev-premium-2026-smooth-black-front-splitter
/jaecoo-j5-premium-2026-carbon-look-batman-front-splitter
/jaecoo-j5-premium-2026-carbon-look-batman-rear-splitter-pair
/jaecoo-j7-diamond-tread-side-steps
/jaecoo-j7-premium-2025-2026-carbon-look-batman-front-splitter
/jaecoo-j7-premium-2025-2026-carbon-look-batman-rear-splitter-pair
/jetour-t2-batman-side-mirror-covers
/kia-sorento-hev-diamond-tread-side-steps
/kia-sorento-um-third-generation-black-side-skirts-4-piece-set
/kia-sorento-um-third-generation-carbon-look-batman-front-splitter
/kia-sorento-um-third-generation-carbon-look-batman-rear-splitter-pair
/kia-sorento-um-third-generation-cut-style-rear-bumper-splitter-pair
/kia-sorento-um-third-generation-finned-black-front-splitter
/kia-sorento-um-third-generation-red-line-side-skirts-4-piece-set
/kia-sportage-2019-2024-carbon-look-batman-front-splitter
/kia-sportage-2019-2024-carbon-look-batman-rear-splitter-pair
/kia-sportage-2019-2024-carbon-look-side-skirts
/kia-sportage-ql-diamond-tread-side-steps
/mg-hs-5d-zinc-leather-key-cover
/mg-hs-diamond-tread-side-steps
/nissan-x-trail-t32-diamond-tread-side-steps
/suzuki-alto-1000-cc-2000-2012-carbon-look-batman-front-splitter
/suzuki-alto-ha36-2019-2026-cut-style-rear-bumper-splitter-pair
/suzuki-alto-ha36-2019-2026-red-centre-front-splitter
/suzuki-alto-ha36-2019-2026-smooth-black-front-splitter
/suzuki-alto-ha36-2019-present-carbon-look-side-skirts
/suzuki-alto-new-5d-zinc-leather-key-cover
/suzuki-liana-2006-2014-black-side-skirts-4-piece-set
/suzuki-liana-2006-2014-carbon-look-batman-rear-splitter-pair
/suzuki-liana-2006-2014-cut-style-rear-bumper-splitter-pair
/suzuki-liana-2006-2014-smooth-black-front-splitter
/suzuki-swift-2010-2021-simple-rear-bumper-lip-pair
/suzuki-swift-2010-2021-winged-finned-front-splitter
/suzuki-swift-2022-2026-black-side-skirts-4-piece-set
/suzuki-swift-2022-2026-carbon-fiber-steering-trim
/suzuki-swift-2022-2026-carbon-look-batman-front-splitter
/suzuki-swift-2022-2026-carbon-look-side-skirts
/suzuki-swift-2022-2026-cut-style-rear-bumper-splitter-pair
/suzuki-swift-2022-2026-finned-black-front-splitter
/suzuki-swift-2022-2026-red-centre-front-splitter
/suzuki-swift-2022-2026-red-line-side-skirts-4-piece-set
/suzuki-swift-2022-2026-simple-rear-bumper-lip-pair
/suzuki-swift-2022-2026-white-centre-front-splitter
/suzuki-swift-2022-2026-winged-finned-front-splitter
/suzuki-swift-new-5d-zinc-leather-key-cover
/tank-500-5d-zinc-leather-key-cover
/toyota-aqua-nhp10-2015-2017-facelift-carbon-look-batman-front-splitter
/toyota-aqua-nhp10-2015-2017-facelift-carbon-look-batman-rear-splitter-pair
/toyota-aqua-nhp10-2015-2017-facelift-carbon-look-side-skirts
/toyota-corolla-2015-5d-zinc-leather-key-cover
/toyota-corolla-altis-facelift-rgb-fog-light-drl-bezels
/toyota-corolla-cross-5d-zinc-leather-key-cover
/toyota-corolla-e100-indus-shape-carbon-look-batman-front-splitter
/toyota-corolla-e120-2002-2008-carbon-look-batman-front-splitter
/toyota-corolla-e140-2009-2014-black-side-skirts-4-piece-set
/toyota-corolla-e140-2009-2014-carbon-look-batman-front-splitter
/toyota-corolla-e140-2009-2014-carbon-look-batman-rear-splitter-pair
/toyota-corolla-e140-2009-2014-carbon-look-side-skirts
/toyota-corolla-e140-2009-2014-cut-style-rear-bumper-splitter-pair
/toyota-corolla-e140-2009-2014-red-centre-front-splitter
/toyota-corolla-e140-2009-2014-red-line-side-skirts-4-piece-set
/toyota-corolla-e140-2009-2014-simple-rear-bumper-lip-pair
/toyota-corolla-e170-2014-2017-carbon-look-batman-rear-splitter-pair
/toyota-corolla-e170-2014-2017-carbon-look-side-skirts
/toyota-corolla-e210-asian-import-carbon-look-batman-front-splitter
/toyota-corolla-e210-asian-import-carbon-look-batman-rear-splitter-pair
/toyota-corolla-e210-asian-import-carbon-look-side-skirts
/toyota-corolla-local-facelift-2018-2026-carbon-look-batman-front-splitter
/toyota-corolla-local-facelift-2018-2026-carbon-look-side-skirts
/toyota-fortuner-4b-5d-zinc-leather-key-cover
/toyota-grande-old-5d-zinc-leather-key-cover
/toyota-mark-x-x120-2004-2009-black-side-skirts-4-piece-set
/toyota-mark-x-x120-2004-2009-carbon-look-side-skirts
/toyota-mark-x-x120-2004-2009-cut-style-rear-bumper-splitter-pair
/toyota-yaris-1-3-5d-zinc-leather-key-cover
/toyota-yaris-1-5-5d-zinc-leather-key-cover
/toyota-yaris-2020-2024-pre-facelift-carbon-look-batman-rear-splitter-pair
/toyota-yaris-hatchback-5d-zinc-leather-key-cover
/wagon-r-led-roof-spoiler
```
Note: `/founder`, `/car-accessories-multan`, `/car-accessories-peshawar`, `/car-accessories-sialkot` and 4 car hubs are in this list too — these are important pages; link them from the homepage/footer and request indexing after Phase 6.

## Appendix C — "Crawled – currently not indexed" (plain URLs; 63 more are `/blogs?search=…` and paginated variants)

```
/hyundai-tucson-premium-metal-key-cover
/suzuki-swift-premium-metal-key-cover
/llms.txt
/blogs/news
/categories/ac-grill-perfumes
/categories/door-guards
/categories/shampoo-foam
/cars/toyota-corolla-axio-2014-2022
/feed/products.xml
/collections/honda-accessories-shop-by-model-crazzycars-pk
/collections/carbon-fiber-car-accessories-shop-online-crazzycars-pk
/pages/faq
/collections/car-splitters-side-skirts.atom
/collections/led-indicator-lights.atom
/pages/return-refund-policy-1
/products/honda-civic-reborn-2006-2011-body-kit-d1-crazzycars-pk
/products/honda-civic-reborn-2006-2011-body-kit-d4-crazzycars-pk
/products/toyota-corolla-2012-2014-black-canadian-style-front-grille-crazzycars-pk
/products/toyota-corolla-2008-2010-complete-body-kit-crazzycars-pk
/products/honda-civic-x-2016-2021-ativus-style-body-kit-d3-crazzycars-pk
/products/honda-civic-reborn-2014-2015-modulo-style-body-kit-crazzycars-pk
/products/canbus-bright-led-indicator-bulbs-2-pcs-crazzycars-pk
```
(`/llms.txt` and `/feed/products.xml` not being indexed is fine — they're for machines. Consider `X-Robots-Tag: noindex` on feeds only, never on `/llms.txt`.)

## Appendix D — Soft 404

```
/shop?q={search_term_string}      (literal SearchAction template)
/blogs?search=…                   (8 URLs: civic, buying, honda, car, carbon, mirror …)
/categories/security-gadgets
/categories/tissue-boxes
/categories/led-sill-plates
/categories/dash-cameras
/categories/ashtrays
/categories/mirror-hangings
/categories/trunk-mats
/categories/all-purpose-cleaners
/categories/car-curtains
/categories/antennas
/categories/seat-belt-accessories
/categories/pressure-washers
/categories/mud-flaps
/categories/engine-cleaners
/categories/microfiber-accessories
/collections/hyundai-accessories-shop-by-model-crazzycars-pk
/collections/toyota-accessories-shop-by-model-crazzycars-pk
```

## Appendix E — Excluded by noindex (review each: intended or not?)

```
/toyota-corolla-e100-indus-shape-carbon-look-side-skirts
/suzuki-liana-2006-2014-carbon-look-side-skirts
/honda-city-2009-2021-premium-metal-key-cover        (now index — confirm)
/universal-car-led-reflector-bumper-side-marker-light (now index — confirm)
/glory-580-pro-premium-metal-key-cover
/oshan-x7-premium-metal-key-cover
/mercedes-benz-e260-premium-metal-key-cover
/audi-a5-premium-metal-key-cover
/categories/seat-covers
/categories/luxury-7d-9d-floor-mats                  (now 301 → /categories/floor-mats)
/categories/dashboard-perfumes
/categories/bumper-protectors
/categories/air-compressors-inflators
/categories/jump-starters-booster-cables
/categories/car-organizers
/categories/car-polish-wax
/categories/power-inverters
/categories/windshield-glass-wash
/account, /checkout                                  (correct)
+ ~25 paginated ?page=N URLs (see D5)
```

## Appendix F — Redirect error (8) — the 4 spot-checked on 19 Dec redirect fine in a browser; check all 8 are single-hop, then validate

```
/product/toyota-corolla-carbon-fiber-interior-door-panels-4pcs-2014-2026
/product/toyota-corolla-carbon-fiber-center-console-gear-glass-holder-2014-2026
/product/toyota-corolla-carbon-fiber-dashboard-trim-3pcs-lcd-2014-2026
/product/toyota-corolla-x-carbon-fiber-interior-door-handle-panels-2014-2026
/products/honda-civic-reborn-2006-2011-carbon-gear-shift-panel-cover
/products/toyota-corolla-2014-2026-side-mirror-led-indicators
/products/universal-car-anti-rust-door-lock-cover-premium-protection-cap
/products/toyota-corolla-2015-2026-led-side-mirror-neon-indicator-pair
```

## Appendix G — Live spot-check results (19 Dec 2026, ~00:40 PKT)

| URL | Result | Action |
| --- | --- | --- |
| `/pages/return-refund-policy-1` | 301 → `/return-refund-policy-1` → **404** | Fix: → `/returns-policy` |
| `/cars/hyundai-elantra-ad-2016-2020` | **404** | Add car alias |
| `/cars/byd-shark6-2025-present` | **404** | Add car alias (or 301 to `/cars`) |
| `/hyundai-tucson-2020-2024-red-centre-front-splitter` | 301 → a **noindex** variant | Re-target to Tucson car hub |
| `/categories/dash-cameras`, `/tissue-boxes`, `/seat-covers`, `/dashboard-perfumes` | 200 + noindex, empty | Apply 1.2 |
| `/categories/security-gadgets` | 410 | OK (consider 301 to parent per 1.2) |
| `/haval-h6-hev-facelift-2025-2026-smooth-black-front-splitter` | 200 + noindex | OK under D3, remove from sitemaps/link blocks |
| `/suzuki-swift-2022-2026-white-centre-front-splitter` | 200 + index | Needs unique content (1.4) |
| `/product/…`, `/products/…` legacy | 301 → product, 200 | OK — confirm single hop |
| `/cars/honda-br-v-2017-present`, `/cars/toyota-prado-j150-2009-2023`, `/cars/byd-atto-3-2025-present`, `/cars/suzuki-wagon-r-2014-present`, `/cars/changan-oshan-x7-2022-present`, `/cars/chery-tiggo-8-pro-2022-present` | 301 → current car page | OK |
| `/blogs/news/*`, `/pages/about-us-…`, `/pages/why-…`, `/pages/faq` | 301 → correct page | OK |
| `/honda-civic-x-2016-2021-carbon-fiber-tweeter-speaker-covers`, `/toyota-fortuner-diamond-tread-side-steps` | 301 → car hub | OK |
| `/ceramic-dinner-plate-set-6pc` | 410 | OK |
| `/founder`, `/car-accessories-multan` | 200 + index | OK — improve internal links |

---

**Start with Phase 0. After Phase 0, send the owner the baseline summary and the Owner Decisions (Section 1) in one message, then continue.**
