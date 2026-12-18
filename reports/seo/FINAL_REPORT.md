# CrazzyCars.pk SEO, GEO and AEO work — final report (19 Dec 2026)

Branch `seo/a-plus`, deployed to the live site through `vps-test`. Every phase was checked on the live site after deploy.

## Commits

| Commit | What |
|---|---|
| 8e398d4b | Phase 0: plan copy, code map (`docs/seo/ARCHITECTURE.md`), read-only crawler, live baseline |
| 20a49aa4 | Phase 1: admin redirects work, dead URLs, junk URLs, empty categories, robots.txt, page 2+ indexable |
| 73f4b228 | Phase 1 fix: empty categories follow merged categories in one step |
| 1176c706 | Phase 2: structured data (store identity, blog posts, info pages, one business node) |
| 4e5088cc | Phase 2 live check reports |
| 43f5ffc9 | Phase 3: headings, per-car titles, footer links |
| 225a64b3 | Phase 5: llms.txt identity, "About the name", IndexNow, Bing verification field, outreach kit |
| 151a2f76 | Phases 8–10: GA4 purchase fix, lead and search events, Website Check SEO checks, `npm run seo:check` |

## Before and after (live crawl of 1,096 URLs)

| Check | Baseline | Final |
|---|---|---|
| Sitemap pages with problems | 0 | 0 |
| Redirects ending on 404 or a hidden page | 10 | 0 |
| Redirects taking 2+ steps (not counting Next.js trailing-slash step) | 2 | 0 |
| Old Google-listed URLs still 404 | 19 | 8 (kept on purpose, see below) |
| Junk URLs answering "gone" (410) | 33 | 38 |
| Structured-data errors | 0 | 0 |
| Structured-data warnings | 81 | 49 (all body-kit delivery price, decision D6) |
| Blog posts with two schema types | 30 | 0 |
| Pages describing the shop twice | 2 | 0 |
| Indexable titles over 60 characters | 20 | 0 |
| Pages whose first sub-heading repeats the main heading | 135 | 2 (privacy, terms — admin text) |
| "[object Object]" in AI catalogue | yes | no |

## What was done, by phase

**Phase 1 — crawl and redirects.** Admin → Redirects is now read by the website (5-minute cache). 10 old Tucson/Sonata/Elantra URLs go to the car page instead of a hidden page. New redirects for old return-policy, blog, category and product URLs. URLs like `/admin*`, `/$`, `/[object` answer 410. Empty categories send visitors to their parent (one step) and open again once they have products; admin Categories shows "Hidden from Google". robots.txt blocks search-result URLs and names AI crawlers. Page 2+ of listings can be indexed, with "– Page N" in the title.

**Phase 2 — structured data.** Store description names the double-z spelling, Gujranwala, other spellings people search, the Google Business Profile and "area served: Pakistan". Blog posts: one type, breadcrumb, author linked to /founder, "Updated" date. Contact and Gujranwala pages point to the one shop instead of a second copy. Info pages and the blog list describe themselves and have breadcrumbs. City pages no longer claim to be a shop in each city. A test fails if any phone number other than the shop or WhatsApp line appears in code.

**Phase 3 — on-page.** Product descriptions that start with the product name as a heading show it as a bold line instead (135 pages). /shop has one heading. /blogs and /sale main headings carry descriptive hidden text; blog title is now "Car Accessories Guides & Buying Tips". Per-car titles fit 60 characters and keep the part name. Footer has "Popular cars" (10 car pages) and "Delivery by city" (9 city pages) links.

**Phase 4 — page weight.** Measured only. Category pages are ~406 KB of HTML; ~215 KB is React page data the browser needs. Core Web Vitals are all green (416 good URLs, 0 poor), and cutting this needs a rebuild of the product listing that could affect cart and filters. Not changed.

**Phase 5 — AI visibility (GEO).** llms.txt has an Identity section (double z, one Gujranwala business, not other "Crazy Cars", founder). Homepage links /llms.txt. About page has "About the name". IndexNow is on: after any admin save that refreshes pages, Bing is told which pages changed (live site only). Admin → Settings → SEO has a Bing Webmaster verification box. `docs/seo/OUTREACH_KIT.md` lists owner-only steps.

**Phase 6 — content.** Not done (see "Not done").

**Phase 7 — reviews.** Already built before this work: orders have a one-click WhatsApp "Ask for review" button with a private review link, and the order records when a review was asked. Nothing sent automatically.

**Phase 8 — analytics.** Bug fixed: GA4 loads late for speed, and a purchase fired before it loaded was lost; events now wait up to 20 seconds. New events: `generate_lead` (WhatsApp or phone click) and `search`. `docs/seo/GA4_SETUP.md` explains events and owner steps.

**Phase 9 — Website Check.** Admin → Website Check now also flags long titles, missing description, missing or wrong canonical, and broken structured data on sitemap pages.

**Phase 10 — guard.** `npm run seo:check` (tests, offline) and `npm run seo:check:live` (tests + full live crawl + structured-data check). It fails on any sitemap page problem, bad redirect, chain or structured-data error. Final live run passed.

## Owner decisions used (defaults)

- D1: shop phone 0330 7767799, WhatsApp 0328 4010007, both from one config file (not Settings; kept on purpose because Settings once held old numbers).
- D2: Settings WhatsApp field left empty; the site falls back to 923284010007.
- D3: per-car variants follow the existing car-tier policy (hidden from Google unless eligible).
- D4: city pages not merged; footer now links them.
- D5: page 2+ indexable with "– Page N".
- D6: no published freight price for body kits.

## 404s kept on purpose (8)

HR-V and BYD Shark 6 car pages (no products yet — will open once products are added), City GD 2003–2006, Elantra AD 2016–2020, Sorento UM 3rd gen (no matching car page), Tucson Hybrid 2025 (owner hold of 11 Nov).

## Not done, and why

- Category/car page weight (Phase 4): needs a listing rebuild; risk to cart/filters; vitals already green.
- Content drafts and data-driven city blocks (Phase 6): need owner facts (delivery times per city, order counts to publish, real install photos). Ground rule: never invent facts.
- Homepage text block: owner removed it on 28 Oct; not re-added.
- Category titles with "from Rs X": skipped; prices change and fixed figures in titles go stale.
- Insights page with figures: needs owner approval of numbers.
- GA4 Measurement Protocol secret: a secret, owner/hosting item.
- Privacy and Terms pages repeat their heading: text is edited in Admin → Pages.

## Owner checklist

1. Bing Webmaster Tools: import from Search Console (or paste the code in Admin → Settings → SEO).
2. GA4: mark `purchase` and `generate_lead` as key events; link Search Console.
3. Search Console: request indexing for /founder, the city pages and top car pages.
4. Answer the open questions below.

## Open questions

1. Are any products genuine branded parts (e.g. Osram)? If so, which, so the real brand is shown.
2. Two old Tucson Hybrid URLs go to the older Tucson page; your 11 Nov hold says not to. Keep or remove?
3. Eight product pages are open to Google but not in the sitemap (Civic ES body kit and spoilers; diamond-tread side steps for Sorento, Tucson Hybrid, Jaecoo J7, Santa Fe). Hide them or add them to the sitemap?

## Checks

Tests: 645 total, 636 pass, 7 fail. The 7 are old failures from before this work, not SEO (defer script copies, customer fitment label, product list loading, 4 server-injected script checks). Two old SEO test failures were outdated and are fixed. All 88 SEO tests pass. Both apps build.
