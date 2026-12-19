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


---

# Round 2 (19 Dec 2026)

All items in the Round 2 list are done and live, except that the new text is saved as drafts for you to publish, and GA4 server-side purchases wait for a secret key from you.

## Before and after

| Check (live crawl) | After Round 1 | After Round 2 |
|---|---|---|
| Sitemap pages with problems | 0 | 0 |
| Redirects ending on an error or hidden page | 0 | 0 |
| Redirects taking 2+ steps | 0 | 0 |
| Structured-data errors | 0 | 0 |
| Pages whose first sub-heading repeats the main heading (new, stricter rule: near-repeats count too) | 54 | 0 |
| Blog posts with a visible FAQ but no FAQ schema | 1 | 0 |
| City pages with too few orders still open to Google | 5 | 0 |
| Civic ES pages in the sitemap | 0 of 3 | 3 of 3 |
| Content drafts waiting for you | 0 | 43 |

## Title changes (quick wins)

Prices are read from the database, so they follow your price changes.

| Page | Before | After |
|---|---|---|
| /cars/honda-civic-x-2016-2021 | Civic X Accessories Pakistan \| Interior, Spoiler | Honda Civic X Interior Accessories from Rs 800 |
| /categories/splitters-side-skirts | Car Side Skirts, Front Splitters | Side Skirts & Splitters from Rs 1,199 |
| /categories/quarter-window-louvers | Window Louvers Price in Pakistan | Quarter Glass Louvers from Rs 1,999 |
| /categories/led-indicator-lights | LED Indicator Bulbs for Cars | LED Indicator Lights for Cars from Rs 1,199 |
| /categories/interior-lights | Car Interior Lights Price in Pakistan | Car Interior & Ambient Lights Price in Pakistan: Rs 499+ |
| /honda-city-2008-2014-complete-body-kit | Honda City Body Kit 2008-2014 Price in Pakistan | Honda City Body Kit Price in Pakistan: Rs 17,000 (2008-2014) |
| /toyota-corolla-x-2017-2020-front-bumper-replacement | Toyota Corolla X 2017-2020 Front Bumper Replacement | Corolla X Bumper Price in Pakistan: Rs 12,499 (2017-2020) |
| /toyota-corolla-grande-steering-wheel-trim-in-carbon-fiber-multimedia | Corolla Grande Steering Wheel Trim (Carbon Look) | Corolla Grande Steering Wheel Carbon-Look Trim: Rs 2,699 |
| /toyota-corolla-grande-2014-2018-carbon-fiber-steering-wheel-paddle-shifters-pair | Toyota Corolla Grande 2014-2018 Carbon Fiber Steering Wheel | Corolla Grande Paddle Shifters Price: Rs 4,999 (Carbon-Look) |

## What changed

1. **Your three answers.** Products have a "genuine manufacturer brand" box; until you fill it, the brand shown to Google is CrazzyCars.pk. The Tucson Hybrid redirects are gone (those URLs answer 404, as your 11 Nov hold asks). The 3 Civic ES pages are in the sitemap. The model-specific diamond-tread side-step pages without orders are hidden from Google; the general SUV page stays open.
2. **Fixes.** The old "match year" post goes to /cars. FAQs written inside a blog post now get FAQ schema. Near-repeat sub-headings are handled. The Elantra AD 2016–2020 page stays 404: 3 Elantra products are live, but the car is in the lowest tier in `storecraft-store/config/carTiers.js`.
3. **Titles and descriptions** for 11 search queries, on the 9 pages above.
4. **robots.txt** needed no change. Round 1 already put the 8 crawler names in one group with identical rules.
5. **City pages** use real order data and fixed-rule FAQs. Cities with fewer than 10 delivered orders in 90 days are hidden from Google: Gujranwala, Faisalabad, Multan, Peshawar and Sialkot. They open by themselves once they reach 10.
6. **Content fields** in the admin for blogs, categories, car pages and products, each with a place for a waiting draft.
7. **43 drafts saved**: 16 car pages, 14 categories, 8 updates to existing posts (5 guide expansions, plus ambient lighting, mirror covers and ABS vs carbon) and 5 new posts. Ambient lighting, mirror covers and carbon were added to posts you already have, so two pages do not compete for one search. All prices come from the live database on 19 Dec.
8. **Insights page** is built from anonymised 2026 orders, and unpublished. Preview and Publish buttons are in [Blog manager](https://admin.crazzycars.pk/blog-manager).
9. **Reviews.** Customers can add a photo on their private review link. The admin shows a suggested reply, a "Delivered, not yet asked" list, and nothing is sent automatically.
10. **GA4 server-side purchase** for orders typed in the admin, sent once per order. It stays off until `GA4_API_SECRET` is set on the server.
11. **Checks.** `npm run seo:check:live` has new rules for repeated sub-headings, FAQ schema and hidden city pages.

## Two problems I caused and fixed on the same day

- Right after the car drafts were saved, the public data feed `/api/vehicles` included their text for about 5 minutes. No page or Google listing showed it. The website can no longer load drafts at all, and a test guards this.
- My new titles called two Corolla Grande parts "carbon". The trim page itself says it is not real carbon fibre. The titles now say "carbon-look".

## Every [[OWNER]] placeholder

**The same one is in 43 of the 43 drafts:** typical delivery days outside Lahore. Give me that once and I can fill it everywhere.

**Car pages (Admin → Car pages, pick the car)**

| Draft | What you need to fill in (besides delivery days) |
|---|---|
| [toyota-corolla-e170-2014-2026](https://admin.crazzycars.pk/car-pages) | nothing else |
| [toyota-corolla-e140-2009-2014](https://admin.crazzycars.pk/car-pages) | nothing else |
| [honda-civic-x-2016-2021](https://admin.crazzycars.pk/car-pages) | nothing else |
| [honda-civic-11th-gen-2022-present](https://admin.crazzycars.pk/car-pages) | nothing else |
| [honda-civic-reborn-2006-2012](https://admin.crazzycars.pk/car-pages) | nothing else |
| [honda-civic-rebirth-2012-2016](https://admin.crazzycars.pk/car-pages) | nothing else |
| [honda-city-2021-present](https://admin.crazzycars.pk/car-pages) | nothing else |
| [honda-city-classic-2009-2020](https://admin.crazzycars.pk/car-pages) | nothing else |
| [suzuki-alto-2020-present](https://admin.crazzycars.pk/car-pages) | nothing else |
| [suzuki-swift-2018-2024](https://admin.crazzycars.pk/car-pages) | confirm you take special orders for unlisted parts; confirm whether a body kit is coming |
| [suzuki-swift-2025-present](https://admin.crazzycars.pk/car-pages) | nothing else |
| [toyota-yaris-2020-present](https://admin.crazzycars.pk/car-pages) | confirm you take special orders for unlisted parts |
| [toyota-aqua-2012-present](https://admin.crazzycars.pk/car-pages) | confirm you take special orders for unlisted parts |
| [haval-h6-2021-present](https://admin.crazzycars.pk/car-pages) | confirm you take special orders for unlisted parts |
| [changan-oshanx7-2022-present](https://admin.crazzycars.pk/car-pages) | confirm you take special orders for unlisted parts; confirm whether a body kit is coming |
| [deepal-s05-2024-present](https://admin.crazzycars.pk/car-pages) | confirm you take special orders for unlisted parts |

**Categories**

| Draft | What you need to fill in (besides delivery days) |
|---|---|
| [led-lighting](https://admin.crazzycars.pk/catalog/categories/6a5ccf34eb06d36eb2ac1aeb/edit) | confirm which LED items need wiring |
| [interior-lights](https://admin.crazzycars.pk/catalog/categories/6a5ccf35eb06d36eb2ac1af8/edit) | confirm which ambient kits need professional fitting |
| [led-indicator-lights](https://admin.crazzycars.pk/catalog/categories/6a5ccf35eb06d36eb2ac1afb/edit) | nothing else |
| [led-headlights-bulbs](https://admin.crazzycars.pk/catalog/categories/6a5ccf35eb06d36eb2ac1afa/edit) | nothing else |
| [splitters-side-skirts](https://admin.crazzycars.pk/catalog/categories/6a5ccf34eb06d36eb2ac1af0/edit) | nothing else |
| [spoilers-diffusers](https://admin.crazzycars.pk/catalog/categories/6a5ccf34eb06d36eb2ac1af1/edit) | nothing else |
| [body-kits-extensions](https://admin.crazzycars.pk/catalog/categories/6a5ccf34eb06d36eb2ac1aef/edit) | confirm whether kits arrive painted or unpainted |
| [side-mirror-covers](https://admin.crazzycars.pk/catalog/categories/6a5ccf34eb06d36eb2ac1af2/edit) | confirm how the covers fix on (clip-on, tape or both) |
| [quarter-window-louvers](https://admin.crazzycars.pk/catalog/categories/6a5ccf34eb06d36eb2ac1af3/edit) | nothing else |
| [steering-wheel-covers](https://admin.crazzycars.pk/catalog/categories/6a5ccf34eb06d36eb2ac1af5/edit) | list the steering cover sizes you stock; no orders recorded yet in Steering Wheel Covers; name the bestseller |
| [floor-mats](https://admin.crazzycars.pk/catalog/categories/6a5e5e6f89c0c8d16c695dc0/edit) | confirm whether 7D/9D mats will be listed again |
| [carbon-fiber](https://admin.crazzycars.pk/catalog/categories/6a5ccf34eb06d36eb2ac1aec/edit) | confirm which listings, if any, are real carbon fibre |
| [multimedia-steering-controls](https://admin.crazzycars.pk/catalog/categories/6a5ccf35eb06d36eb2ac1af6/edit) | confirm which head units the buttons work with, factory or Android |
| [gadgets](https://admin.crazzycars.pk/catalog/categories/6a5e5e6c89c0c8d16c695db1/edit) | nothing else |

**Updates waiting on existing posts**

| Draft | What you need to fill in (besides delivery days) |
|---|---|
| [best-body-kit-styles-toyota-corolla-pakistan](https://admin.crazzycars.pk/blog-manager/6a69275340020f627d5ef259) | confirm this D-code guide matches your Corolla kits; give a typical paint and fitting range, or say you don't publish one; confirm the material of the D-series Corolla kits; confirm whether Corolla kits arrive unpainted (primer) or painted |
| [honda-civic-accessories-guide-every-generation](https://admin.crazzycars.pk/blog-manager/6a69275440020f627d5ef25c) | nothing else |
| [honda-city-2021-modification-cost-pakistan](https://admin.crazzycars.pk/blog-manager/6ad28b6c1cbccb2dc1542ff5) | give a typical paint and fitting range, or say you don't publish one; add one line on how the two kits differ, for example which sits lower |
| [7d-vs-9d-vs-tpe-floor-mats-pakistan](https://admin.crazzycars.pk/blog-manager/6ad28b6c1cbccb2dc1542ff4) | if you plan to stock 7D/9D again, add the models here; confirm whether 7D/9D mats will return |
| [front-splitters-side-skirts-buying-guide-pakistan](https://admin.crazzycars.pk/blog-manager/6abee0ce1a5ff4b66dc039fc) | confirm what fixings come in the box for car-specific sets |
| [led-ambient-lighting-car-buyer-guide](https://admin.crazzycars.pk/blog-manager/6a69275340020f627d5ef25a) | nothing else |
| [side-mirror-covers-carbon-fiber-accents-guide](https://admin.crazzycars.pk/blog-manager/6a69275a40020f627d5ef265) | confirm whether any mirror cover is real carbon fibre; confirm which sets stick on top and which replace the factory cap |
| [abs-vs-real-carbon-fiber-car-accessories-pakistan](https://admin.crazzycars.pk/blog-manager/6abee085b8e67675040d3def) | name any listing that is real woven carbon fibre, or confirm there are none |

**New posts (status: draft)**

| Draft | What you need to fill in (besides delivery days) |
|---|---|
| [car-hud-heads-up-display-price-pakistan-guide](https://admin.crazzycars.pk/blog-manager/6b265163f27584e726c74896) | list any cars where customers found the HUD did not work |
| [devil-eye-car-eye-led-lights-pakistan-guide](https://admin.crazzycars.pk/blog-manager/6b265163f27584e726c7489c) | confirm how the digital eyes panels are powered and what is in the box |
| [brembo-style-caliper-covers-pakistan-guide](https://admin.crazzycars.pk/blog-manager/6b265163f27584e726c748a2) | give the cover's length, width and depth so buyers can check the space themselves |
| [abs-vs-fibreglass-body-kits-pakistan](https://admin.crazzycars.pk/blog-manager/6b265163f27584e726c748a8) | add a typical paint and preparation cost for each material, if you know it |
| [led-vs-halogen-vs-hid-car-bulbs-pakistan](https://admin.crazzycars.pk/blog-manager/6b265164f27584e726c748ae) | confirm whether you will stock LED headlight bulbs; confirm, or add the ones you stock |

Each draft also carries a note reminding you to fill in or delete every `[[OWNER: ...]]` marker. Do not publish a draft that still has one.

## Things I noticed and did not change

- **Text that looks wrong on live pages.** The Corolla Grande steering trim description says "made from high-quality carbon fiber" while its FAQ says it is not real carbon fibre. The premium ambient kit and Yofer ABS kit FAQs quote fixed prices (Rs 6,500 and Rs 37,999), which go stale when prices change. Old City kit and mat prices, and a splitter FAQ with Rs 250 delivery, are corrected in the drafts.
- **Products that look misfiled.** Suzuki Alto 2018–2023 steering buttons are also tagged Corolla 2014–2026. The Civic X Carbon Steering Trim Cover and two quarter covers are under Side Mirror Covers. Corolla 2009–2014 dragon-style mirror indicator is under Multimedia Steering Controls. The Hand Gesture light, Angel Wings light and LED gear knob are under LED Headlights & Bulbs. The Corolla steering monogram is under Steering Wheel Covers.
- **ABS vs carbon post.** Its address currently redirects to the Carbon Fiber category. The redirect has to be removed when you publish it.

## Your to-do list

1. Send me (or fill in) the delivery days outside Lahore.
2. Publish the drafts: open one, press "Load draft into editor", fill in the `[[OWNER]]` markers, then save. Start with Corolla E170, Civic X, LED lighting and body kits.
3. Add a main photo to each of the 5 new posts before publishing.
4. Preview the insights page and publish it if you are happy with the numbers.
5. Search Console → request indexing for the 9 pages in the title table, the 3 Civic ES pages, and each page you publish.
6. Orders → "Delivered, not yet asked": start sending WhatsApp review requests.
7. GA4 → Admin → Data streams → Measurement Protocol API secrets → Create. Whoever manages hosting adds it as `GA4_API_SECRET` on the admin app. Do not paste it in chat.
8. Decide: should the Gujranwala page be open to Google even with few orders? I recommend yes, because your shop is there.
9. Decide: should the Elantra 2016–2020 page be opened?

## Commits

6133b7eb, aa59dbf3, 6ee9ba91, 5be76135, ff371cd0, ec51e7ba, 91556a1b, d885424d, 021d2c5a, 7cf63ca1, 5e14fc14, 908c124d, 19b7e898, 8913e74f, c8bfb717, c08c2bc1, 62bcccd3, 480a429d, c595ef39, 4abdf338, cb020783

## Tests

668 tests: 659 pass, 7 fail, 2 skipped. Both apps build and the live SEO check passed (1,094 pages). That full check started before the last two small fixes (drafts in the data feed, carbon-look wording); those two were checked directly on the live site. The 7 failures are older than this work and are not about SEO:

1. both copies of the defer script stay identical
2. customerFitmentLabel uses Exact Fit / Compatible / Universal / Unverified
3. product page loads the list server-side and renders it first
4. server-injected script: a failed stylesheet is not left stuck on print
5. server-injected script: critical CSS stays on when a stylesheet fails
6. server-injected script: critical CSS switches off only after every deferred sheet loaded
7. server-injected script: stylesheet applies as soon as it loads
