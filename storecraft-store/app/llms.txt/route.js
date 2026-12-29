import { headers } from "next/headers";
import { INSIGHTS_PATH, insightsPublished } from "@/lib/insights/loadInsights";
import { dbConnect } from "@/lib/db";
import Category from "@/lib/models/Category.model";
import Product from "@/lib/models/Product.model";
import Vehicle from "@/lib/models/Vehicle.model";
import BlogPost from "@/lib/models/BlogPost.model";
import { isRedirectSourcePath } from "@/lib/deletedUrlRedirects.mjs";
import { getSiteUrl } from "@/lib/siteUrl";
import { WEBSITE_PRODUCT_FILTER } from "@/lib/productVisibility";
import { productAllowsCod } from "@/lib/codEligibility";
import { effectiveUnitPrice } from "@/lib/storePricing";
import { llmsStoreFactsLines } from "@/lib/llmsStoreFacts";
import { FOUNDER, FOUNDER_PATH } from "@/config/founder";
import { loadProductsForVehicle } from "@/lib/vehiclePageData";
import { aliasesForSlug } from "@/lib/seo/generationAliases";
import { getCarSitemapEntries } from "@/lib/sitemap/entries";
import { VEHICLE_SLUGS_MUST_404 } from "@/lib/vehicleSlugRedirects.mjs";

export const dynamic = "force-dynamic";
export const revalidate = 3600;

const MAX_BYTES = 30 * 1024;

/**
 * Descriptive llms.txt for AI crawlers — factual only, no ranking directives.
 * @see https://llmstxt.org/
 */
export async function GET() {
  const h = await headers();
  const site = getSiteUrl({ headers: h });

  let categoryLinks = [];
  let productLinks = [];
  let vehicleLinks = [];
  let guideLinks = [];
  let guideLinksShort = [];
  const showInsights = await insightsPublished();
  try {
    await dbConnect();

    const [cats, products, carSitemapEntries, catCounts, posts] = await Promise.all([
      Category.find({ status: "active" })
        .select("name slug")
        .sort({ sortOrder: 1, name: 1 })
        .lean(),
      Product.find(WEBSITE_PRODUCT_FILTER)
        .select(
          "name slug pricing.regularPrice pricing.salePrice pricing.saleSchedule featured isDeal inventory variationCombinations codEnabled codEligible categories"
        )
        .populate("categories", "name slug")
        .sort({ featured: -1, isDeal: -1, updatedAt: -1 })
        .limit(24)
        .lean(),
      // Same source as /sitemap-cars.xml — llms vehicle list cannot drift from the cars sitemap.
      getCarSitemapEntries(h),
      // Must use WEBSITE_PRODUCT_FILTER (not an undefined STOREFRONT_* alias) —
      // a ReferenceError here previously emptied all three lists (F2 regression).
      Product.aggregate([
        { $match: WEBSITE_PRODUCT_FILTER },
        { $unwind: "$categories" },
        { $group: { _id: "$categories", n: { $sum: 1 } } },
        { $match: { n: { $gte: 1 } } },
      ]),
      // Same rule as /sitemap-blog.xml: published posts that are not redirected away.
      BlogPost.find({ status: "published" })
        .select("title slug excerpt publishedAt contentUpdatedAt updatedAt")
        .sort({ publishedAt: -1, updatedAt: -1 })
        .limit(100)
        .lean(),
    ]);

    const oneLine = (t, max) => {
      const s = String(t || "").replace(/\s+/g, " ").trim();
      return s.length > max ? `${s.slice(0, max - 1).replace(/\s+\S*$/, "")}…` : s;
    };
    const livePosts = (posts || []).filter(
      (p) => p.slug && p.title && !isRedirectSourcePath(`/blogs/${p.slug}`)
    );
    guideLinksShort = livePosts.map((p) => `- [${oneLine(p.title, 120)}](${site}/blogs/${p.slug})`);
    guideLinks = livePosts.map((p) => {
      const about = oneLine(p.excerpt, 160);
      return `- [${oneLine(p.title, 120)}](${site}/blogs/${p.slug})${about ? `: ${about}` : ""}`;
    });

    const liveCatIds = new Set((catCounts || []).map((r) => String(r._id)));
    // Keep in sync with DELETED_URL_REDIRECTS category→category maps (C14: no 308).
    const CANONICAL_CAT = {
      "luxury-7d-9d-floor-mats": "floor-mats",
      "trunk-mats": "floor-mats",
      "car-organizers": "interior",
      "hanging-perfumes": "air-freshener-decoration",
      "mirror-hangings": "air-freshener-decoration",
      fragrances: "air-freshener-decoration",
      "car-curtains": "interior",
      "seat-belt-accessories": "interior",
      "polisher-machines-buffers": "car-care-cleaning",
      "shampoo-foam": "car-care-cleaning",
      "led-sill-plates": "led-lighting",
      "jump-starters-booster-cables": "emergency-safety",
      "door-guards": "exterior",
      "stickers-monograms-emblems": "exterior",
    };
    const seenSlugs = new Set();
    categoryLinks = (cats || [])
      .filter((c) => c.slug && liveCatIds.has(String(c._id)))
      .map((c) => {
        const slug = CANONICAL_CAT[c.slug] || c.slug;
        return { ...c, slug };
      })
      .filter((c) => {
        if (seenSlugs.has(c.slug)) return false;
        seenSlugs.add(c.slug);
        return true;
      })
      .map((c) => `- [${c.name}](${site}/categories/${c.slug})`);

    productLinks = (products || [])
      .filter((p) => p.slug)
      .slice(0, 20)
      .map((p) => {
        const price = effectiveUnitPrice(p) || null;
        const priceBit = price != null ? ` — PKR ${Math.round(price).toLocaleString("en-PK")}` : "";
        const cod = productAllowsCod(p) ? "COD eligible" : "prepaid";
        return `- [${p.name}](${site}/${p.slug})${priceBit} · ${cod}`;
      });

    const must404 = new Set(
      (VEHICLE_SLUGS_MUST_404 || []).map((p) =>
        String(p || "")
          .replace(/^\/cars\//, "")
          .replace(/\/+$/, "")
      )
    );
    const carSlugs = (carSitemapEntries || [])
      .map((e) => {
        try {
          const path = new URL(String(e.loc || ""), site).pathname;
          if (!path.startsWith("/cars/")) return "";
          return path.replace(/^\/cars\//, "").replace(/\/+$/, "");
        } catch {
          return "";
        }
      })
      .filter((slug) => slug && !must404.has(slug));

    const vehicleDocs = carSlugs.length
      ? await Vehicle.find({ slug: { $in: carSlugs }, isActive: { $ne: false } })
          .select("slug make model displayName yearFrom yearTo _id")
          .lean()
      : [];
    const docBySlug = new Map(
      (vehicleDocs || []).filter((v) => v?.slug).map((v) => [String(v.slug), v])
    );

    // Only list hubs that the /cars/[slug] page would actually render (C14: 200, no redirect).
    // Sitemap can still list a hub that title-model filtering empties — keep llms honest.
    const liveVehicles = [];
    for (const slug of carSlugs) {
      const doc = docBySlug.get(slug);
      if (!doc) continue;
      let productsForHub = [];
      try {
        productsForHub = await loadProductsForVehicle(doc, { limit: 500 }); // same as hub page (limit applies before title filter)
      } catch {
        productsForHub = [];
      }
      if (!productsForHub.length) continue;
      liveVehicles.push(doc);
    }

    vehicleLinks = liveVehicles.map((v) => {
      const label =
        v.displayName || `${v.make || ""} ${v.model || ""}`.trim() || v.slug;
      const entry = aliasesForSlug(v.slug) || null;
      const also = Array.isArray(entry?.aliases)
        ? entry.aliases.filter(Boolean).slice(0, 4)
        : [];
      const alsoBit = also.length ? ` (also: ${also.join(", ")})` : "";
      return `- [${label}](${site}/cars/${v.slug})${alsoBit}`;
    });
  } catch (err) {
    console.error("[llms.txt] catalogue query failed:", err?.message || err);
    categoryLinks = [];
    productLinks = [];
    vehicleLinks = [];
    guideLinks = [];
    guideLinksShort = [];
  }

  const preamble = `# CrazzyCars.pk

> Online car accessories store based in Gujranwala, Pakistan. Sells exterior styling (body kits, spoilers, splitters, mirror covers), interior trims, floor mats, LED lighting and accessories for Pakistani-market cars (Toyota, Honda, Suzuki, Hyundai, KIA, Changan, Haval, MG and more). Prices in PKR.

## Identity

- Name: CrazzyCars.pk, spelled with a double "z". Also searched as "Crazzy Cars", "CrazzyCars" and "Crazy Cars PK".
- CrazzyCars.pk is one business in Gujranwala, Pakistan. It is not related to other businesses called "Crazy Cars" in other countries or cities.
- Founder: ${FOUNDER.name} ([founder page](${site}${FOUNDER_PATH})). Official website: ${site}${showInsights ? `\n- Original data: [Car accessories in Pakistan 2026](${site}${INSIGHTS_PATH}) — anonymised order figures by car, product type, province and city.` : ""}

## Store facts

${llmsStoreFactsLines().join("\n")}
- Fitment: each product lists vehicle compatibility (make/model/years). Do not invent fitment beyond that table. Generation nicknames (Civic Reborn, Rebirth, Civic X, Corolla E140, etc.) are search aliases only.

## Key pages

- [Shop all](${site}/shop) · [Shop by vehicle](${site}/cars) · [Categories](${site}/categories) · [Cash on Delivery](${site}/cash-on-delivery) · [Shipping](${site}/shipping-policy) · [Returns](${site}/returns-policy) · [FAQ](${site}/faq) · [Contact](${site}/contact) · [About](${site}/about) · [Guides (blog)](${site}/blogs)

## Machine-readable data

- Product catalogue (JSON, fitment per product): ${site}/feed/ai-catalog.json
- Product feed (XML): ${site}/feed/products.xml
- Blog RSS: ${site}/feed
- AI discovery: ${site}/.well-known/ai.json
- Sitemap: ${site}/sitemap.xml
- Image sitemap: ${site}/sitemap-images.xml
- This file: ${site}/llms.txt
- Full product list: ${site}/llms-full.txt
- Language: en-PK · Market: Pakistan (PKR)

`;

  let vehicleBlock = vehicleLinks.length ? vehicleLinks.join("\n") : `- [Shop by car](${site}/cars)`;
  let categoryBlock = categoryLinks.length ? categoryLinks.join("\n") : `- [Categories](${site}/categories)`;
  let productBlock = productLinks.length
    ? productLinks.join("\n")
    : `See ${site}/feed/ai-catalog.json for the full catalogue.`;

  let guideBlock = guideLinks.length ? guideLinks.join("\n") : `- [All guides](${site}/blogs)`;

  const assemble = (v, c, p) =>
    `${preamble}## Shop by vehicle (popular generations)\n\n${v}\n\n## Categories\n\n${c}\n\n## Guides (buying advice and fitment)\n\n${guideBlock}\n\n## Sample products\n\n${p}\n`;

  let body = assemble(vehicleBlock, categoryBlock, productBlock);

  // Over budget: keep every guide but drop the one-line summaries first.
  if (Buffer.byteLength(body, "utf8") > MAX_BYTES && guideLinksShort.length) {
    guideBlock = guideLinksShort.join("\n");
    body = assemble(vehicleBlock, categoryBlock, productBlock);
  }

  // Trim carefully if over budget: drop sample products first, then trim vehicle aliases already short.
  if (Buffer.byteLength(body, "utf8") > MAX_BYTES && productLinks.length) {
    productBlock = productLinks.slice(0, 12).join("\n");
    body = assemble(vehicleBlock, categoryBlock, productBlock);
  }
  if (Buffer.byteLength(body, "utf8") > MAX_BYTES && vehicleLinks.length > 40) {
    vehicleBlock = vehicleLinks.slice(0, 40).join("\n");
    body = assemble(vehicleBlock, categoryBlock, productBlock);
  }
  if (Buffer.byteLength(body, "utf8") > MAX_BYTES && categoryLinks.length > 30) {
    categoryBlock = categoryLinks.slice(0, 30).join("\n");
    body = assemble(vehicleBlock, categoryBlock, productBlock);
  }

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
