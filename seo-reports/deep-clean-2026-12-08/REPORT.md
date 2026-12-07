# CrazzyCars.pk deep clean — SEO / AEO / GEO / Admin / Frontend

**Date:** 2026-12-08  
**Scope:** Live crawl of `crazzycars.pk` + code audit of `storecraft-store` / `storecraft-admin`  
**Branch:** `vps-test`

## Verdict

Storefront SEO/AEO/GEO foundations are strong (sitemaps, robots for AI bots, `llms.txt`, LocalBusiness NAP, FAQ/speakable, product OG cards). This pass fixed real breakage in the AI catalog search API, stale product SERP titles that dropped car makes, brand residue in browser storage, admin review product picker limits, airbill shipper phone, and homepage URL consistency.

## Fixed in this pass

| Area | Issue | Fix |
|------|--------|-----|
| AEO | `/ai/catalog` returned `image: null` for every product | Include `media images image` (and identifiers) in Mongo `.select()` |
| SEO | PDP `<title>` dropped Toyota/Honda when stale `seo.metaTitle` used `\| Price in PKR` | Prefer product `name` when stored title drops the leading make; strip legacy PKR suffix → `\| CrazzyCars.pk` |
| SEO | Homepage canonical vs sitemap/JSON-LD trailing slash | Sitemap + org/homepage schema URL match apex without `/` |
| Frontend | `sialkot_*` wishlist/compare keys & events | Migrated to `crazzycars_*` with legacy read/clear |
| Admin | Theme key `sialkot-theme` in HTML source | `crazzycars-theme` + migrate |
| Admin | Reviews product dropdown limited to 100 / blank on edit | `lite=1&limit=500`, toast on error, merge current product into options |
| Admin | Airbill shipper phone `0309…` | Align to shop CALL line `+92 330 7767799` + Citi Housing pickup |
| Admin | Wrong WhatsApp placeholders `923244220007` | Canonical order WA `923284010007` |
| Admin | Pages route topbar title “Admin” | `/pages` → “Pages” |
| Admin | SEO OG field outdated hint | Point to live default banner URL |

## Already healthy (verified live)

- **robots.txt** — AI bots allowed; private paths disallowed; sitemap declared  
- **Sitemap index** — products / categories / cars / pages / blog / images all HTTP 200  
- **Homepage meta** — title, description, OG (1648×928 banner), Twitter large image, `en_PK`  
- **H1** — single H1 on sampled templates  
- **www → apex** — permanent redirect  
- **`/search`** — 308 → `/shop` (query preserved); shop results `noindex`  
- **llms.txt** + **`.well-known/ai.json`** + **`/feed/ai-catalog.json`**  
- **GEO** — AutoPartsStore JSON-LD with Gujranwala NAP, geo coords, 24/7 hours, WhatsApp + CALL contact points  
- **Product OG** — still product-specific (`/og/p/…`), not the default banner  

## Deferred (needs owner approval / DB write)

1. **Bulk clear or rewrite stored `seo.metaTitle`** in Mongo for titles that already include the make but still say `| Price in PKR` — code now recovers make-drop cases; remaining titles can be cleaned in admin or via approved migration after backup.  
2. **Settings document phone fields** if DB still holds `0324…` — placeholders/defaults fixed; live Settings values should be confirmed in admin UI.  
3. **Duplicate Pages UIs** (`/pages` vs `/pages-manager`) — consolidate later.  
4. **Default courier “Postex”** vs Leopards-first ops — label polish only; booking path already Leopards-capable.  
5. **aggregateRating** on Product JSON-LD — only when real review aggregates exist.

## NAP reference (source of truth)

| Role | Number |
|------|--------|
| Shop / CALL (GBP) | +92 330 7767799 |
| WhatsApp order | 0328 4010007 |
| Address | Block A6, Phase 1, Citi Housing, Gujranwala, Punjab, 52203 |
