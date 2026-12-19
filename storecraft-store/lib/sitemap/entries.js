import { dbConnect } from "@/lib/db";
import { INSIGHTS_PATH, insightsPublished } from "@/lib/insights/loadInsights";
import Product from "@/lib/models/Product.model";
import Category from "@/lib/models/Category.model";
import Vehicle from "@/lib/models/Vehicle.model";
import Page from "@/lib/models/Page.model";
import BlogPost from "@/lib/models/BlogPost.model";
import { absoluteUrl } from "@/lib/siteUrl";
import { MAX_SITEMAP_URLS, safeLastModDate } from "@/lib/sitemap/xml";
import { getCategoryIdsWithProducts } from "@/lib/storeCategoryData";
import {
  STOREFRONT_PRODUCT_FILTER,
  WEBSITE_PRODUCT_FILTER,
  SITEMAP_LISTING_EXTRA,
} from "@/lib/productVisibility";
import { CITY_LANDING_DEFAULTS, CITY_LANDING_SLUGS, cityPath } from "@/lib/cityLandingPages";
import { cityIsIndexable, getCityStats } from "@/lib/cityStats";
import { isRedirectSourcePath } from "@/lib/deletedUrlRedirects.mjs";
import { PRODUCT_SITEMAP_FORCE } from "@/config/productIndexOverrides";
import {
  productHasExternalCanonical,
  productHasRealImage,
  resolvePrimaryProductImageUrl,
} from "@/lib/productImages";
import { displayProductName } from "@/lib/displayProductName";
import { loadProductsForVehicle } from "@/lib/vehiclePageData";
import {
  isTier1PerCarSitemapProduct,
  shouldDelistFromDiscovery,
} from "@/lib/seo/carTierPolicy";

/** Active website products with a sellable price and no deleted-URL redirect. */
const SITEMAP_PRODUCT_FILTER = {
  ...WEBSITE_PRODUCT_FILTER,
  ...SITEMAP_LISTING_EXTRA,
  $or: [
    { "pricing.salePrice": { $gt: 0 } },
    { "pricing.regularPrice": { $gt: 0 } },
  ],
};

const SITEMAP_PRODUCT_FIELDS =
  "slug updatedAt createdAt pricing media images image seo primaryCarSlug onCarPreviews compatibleVehicles compatibleCars vehicleCompatibility inventory";

/** Sitemap products, plus owner-forced pages that are hidden from listings (priced and in stock only). */
async function loadSitemapProducts(fields = SITEMAP_PRODUCT_FIELDS) {
  const [main, forced] = await Promise.all([
    Product.find(SITEMAP_PRODUCT_FILTER).select(fields).lean(),
    Product.find({ ...STOREFRONT_PRODUCT_FILTER, slug: { $in: [...PRODUCT_SITEMAP_FORCE] } })
      .select(fields)
      .lean(),
  ]);
  const seen = new Set(main.map((p) => p.slug));
  const extra = forced.filter((p) => {
    if (seen.has(p.slug)) return false;
    const price = Number(p.pricing?.salePrice) > 0 ? p.pricing.salePrice : p.pricing?.regularPrice;
    const qty = Number(p.inventory?.quantity ?? 0);
    const tracked = p.inventory?.trackInventory !== false;
    return Number(price) > 0 && (!tracked || qty > 0);
  });
  return [...main, ...extra];
}

function isSitemapEligibleProduct(p) {
  if (!p?.slug || isRedirectSourcePath(`/${p.slug}`)) return false;
  if (!productHasRealImage(p)) return false;
  if (productHasExternalCanonical(p)) return false;
  if (p?.seo?.excludeFromSitemap === true) return false;
  // Car-tier SEO: tier 3 always; tier 2 (Batman + other R3 safe) out of sitemaps —
  // except pages the owner listed in PRODUCT_SITEMAP_FORCE (19 Dec 2026).
  if (shouldDelistFromDiscovery(p) && !PRODUCT_SITEMAP_FORCE.includes(p.slug)) return false;
  return true;
}

/** Static storefront routes (no query strings, no redirect aliases). */
const STATIC_PAGE_PATHS = [
  "/",
  "/shop",
  "/categories",
  "/cars",
  "/sale",
  "/blogs",
  "/faq",
  "/cash-on-delivery",
  "/advance-payment",
  "/contact",
  "/about",
  "/founder",
  "/shipping-policy",
  "/returns-policy",
  "/privacy-policy",
  // /terms-conditions only when a published CMS page exists (see cmsPageEntries).
  ...CITY_LANDING_SLUGS.map((slug) => cityPath(slug)),
];

const RESERVED_PAGE_SLUGS = new Set([
  "shop",
  "sale",
  "categories",
  "cars",
  "blogs",
  "blog",
  "faq",
  "cash-on-delivery",
  "contact",
  "founder",
  "about",
  "about-us",
  "cart",
  "checkout",
  "account",
  "api",
  "feed",
  "search",
  "wishlist",
  "compare",
  "track-order",
  "order-confirmation",
  "products",
  "collections",
  "posts",
  "pages",
  "shipping-policy",
  "returns-policy",
  "privacy-policy",
  "track-order",
]);

async function categoryIdsWithProducts() {
  return getCategoryIdsWithProducts();
}

async function vehicleIdsWithProducts() {
  const rows = await Product.aggregate([
    {
      $match: {
        ...STOREFRONT_PRODUCT_FILTER,
        compatibleVehicles: { $exists: true, $type: "array", $ne: [] },
      },
    },
    { $unwind: "$compatibleVehicles" },
    { $group: { _id: "$compatibleVehicles" } },
  ]);
  return new Set(rows.map((r) => String(r._id)));
}

function toEntry(headers, path, lastmod, changefreq, priority) {
  // Final crawl URL only: strip trailing slashes. Homepage matches the live canonical
  // (https://crazzycars.pk with no trailing slash) — absoluteUrl("/") keeps a slash.
  const raw = String(path || "/");
  const normalized =
    raw === "/" ? "/" : raw.replace(/\/+$/, "") || "/";
  let loc = absoluteUrl(normalized, { headers });
  if (normalized === "/") loc = String(loc || "").replace(/\/+$/, "");
  return {
    loc,
    lastmod: lastmod || undefined,
    changefreq,
    priority,
  };
}

function asDate(value) {
  try {
    if (value == null) return null;
    if (typeof value === "object" && !(value instanceof Date)) {
      if (Object.keys(value).length === 0) return null;
    }
    const d = value instanceof Date ? value : new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

function maxDate(...values) {
  let max = null;
  for (const value of values) {
    const d = asDate(value);
    if (!d) continue;
    if (!max || d > max) max = d;
  }
  return max;
}

function maxUpdatedAt(docs) {
  return docs.reduce(
    (max, doc) => maxDate(max, doc?.contentUpdatedAt, doc?.updatedAt, doc?.publishedAt),
    null
  );
}

/**
 * Static routes previously omitted lastmod (Bing/GSC often surface that as "now").
 * Derive real timestamps from catalog / CMS freshness — never Date.now().
 */
function staticPageLastmod(path, { products, categories, vehicles, blogPosts, cmsBySlug }) {
  const maxProduct = maxUpdatedAt(products);
  const maxCategory = maxUpdatedAt(categories);
  const maxVehicle = maxUpdatedAt(vehicles);
  const maxBlog = maxUpdatedAt(blogPosts);
  const catalogFloor = maxDate(maxProduct, maxCategory, maxVehicle, maxBlog);

  let lastmod = null;
  switch (path) {
    case "/":
      lastmod = catalogFloor;
      break;
    case "/shop":
    case "/sale":
      lastmod = maxProduct;
      break;
    case "/categories":
      lastmod = maxCategory;
      break;
    case "/cars":
      lastmod = maxVehicle;
      break;
    case "/blogs":
      lastmod = maxBlog;
      break;
    case "/faq":
      lastmod = maxDate(cmsBySlug.get("faq"), maxBlog);
      break;
    case "/cash-on-delivery":
      lastmod = null;
      break;
    case "/contact":
      lastmod = cmsBySlug.get("contact") || cmsBySlug.get("contact-us");
      break;
    case "/about":
      lastmod = cmsBySlug.get("about") || cmsBySlug.get("about-us");
      break;
    case "/shipping-policy":
      lastmod = cmsBySlug.get("shipping-policy");
      break;
    case "/returns-policy":
      lastmod = cmsBySlug.get("returns-policy");
      break;
    case "/privacy-policy":
      lastmod = cmsBySlug.get("privacy-policy");
      break;
    case "/terms-conditions":
      lastmod = cmsBySlug.get("terms-conditions");
      break;
    default:
      lastmod = null;
  }

  // Never emit a missing lastmod for static routes (tools treat that as "now").
  return lastmod || catalogFloor;
}

function paginateEntries(entries, chunkIndex = 0) {
  const start = chunkIndex * MAX_SITEMAP_URLS;
  return entries.slice(start, start + MAX_SITEMAP_URLS);
}

export async function fetchSitemapContext(headers) {
  // absoluteUrl("/") returns origin with a trailing slash; strip it so
  // `${siteUrl}/sitemap-*.xml` does not become `https://host//sitemap-*.xml`.
  const siteUrl = absoluteUrl("/", { headers }).replace(/\/+$/, "");

  await dbConnect();

  const [products, categories, vehicles, withProducts, vehiclesWithProducts, cmsPages, blogPosts] =
    await Promise.all([
      loadSitemapProducts(),
      Category.find({ status: "active" }).select("slug updatedAt createdAt contentUpdatedAt _id").lean(),
      Vehicle.find({ isActive: true }).select("slug updatedAt createdAt contentUpdatedAt _id").lean(),
      categoryIdsWithProducts(),
      vehicleIdsWithProducts(),
      Page.find({ status: "published" }).select("slug updatedAt createdAt").lean(),
      BlogPost.find({ status: "published" })
        .select("slug updatedAt createdAt publishedAt contentUpdatedAt")
        .lean(),
    ]);

  const productSlugSet = new Set(
    products.map((p) => String(p.slug || "").toLowerCase()).filter(Boolean)
  );

  const cmsBySlug = new Map();
  for (const page of cmsPages) {
    const slug = String(page.slug || "").trim().toLowerCase();
    if (!slug) continue;
    cmsBySlug.set(slug, asDate(page.updatedAt));
  }

  const lastmodCtx = { products, categories, vehicles, blogPosts, cmsBySlug };

  const eligibleProducts = products.filter(isSitemapEligibleProduct);
  // Tier-1 Batman per-car PDPs live only in sitemap-per-car.xml (E1/E2).
  const productEntries = eligibleProducts
    .filter((p) => !isTier1PerCarSitemapProduct(p))
    .map((p) =>
      toEntry(
        headers,
        `/${p.slug}`,
        safeLastModDate(p.updatedAt, p.createdAt),
        "weekly",
        0.7
      )
    );
  const perCarEntries = eligibleProducts
    .filter((p) => isTier1PerCarSitemapProduct(p))
    .map((p) =>
      toEntry(
        headers,
        `/${p.slug}`,
        safeLastModDate(p.updatedAt, p.createdAt),
        "weekly",
        0.8
      )
    );

  const categoryEntries = categories
    .filter((c) => c.slug && withProducts.has(String(c._id)) && !isRedirectSourcePath(`/categories/${c.slug}`))
    .map((c) =>
      toEntry(
        headers,
        `/categories/${c.slug}`,
        safeLastModDate(c.contentUpdatedAt, c.updatedAt, c.createdAt),
        "weekly",
        0.8
      )
    );

  // Mirror /cars/[slug] render rules: ObjectId assignment alone is not enough —
  // title-model conflict filtering can empty a hub (BR-V soft-404). Only emit
  // hubs that loadProductsForVehicle would actually keep (≥1 product).
  const carCandidates = vehicles.filter(
    (v) =>
      v.slug &&
      vehiclesWithProducts.has(String(v._id)) &&
      !isRedirectSourcePath(`/cars/${v.slug}`)
  );
  const carLiveFlags = await Promise.all(
    carCandidates.map(async (v) => {
      try {
        // Same limit as the hub page: the limit applies before title-model filtering, so
        // { limit: 1 } could drop a live hub whose newest product is a reject.
        const kept = await loadProductsForVehicle(v, { limit: 500 });
        return kept.length > 0;
      } catch {
        return false;
      }
    })
  );
  const carEntries = carCandidates
    .filter((_, i) => carLiveFlags[i])
    .map((v) => {
      // Car hub lastmod = vehicle document only (contentUpdatedAt → updatedAt).
      // Do not blend in product freshness — that made every lastmod look like
      // "build/reindex time" after catalogue bulk updates.
      const lastmod = safeLastModDate(v.contentUpdatedAt, v.updatedAt, v.createdAt);
      return toEntry(headers, `/cars/${v.slug}`, lastmod, "weekly", 0.8);
    });

  // City pages with fewer than 10 delivered orders in 90 days are noindex: keep them out.
  const hiddenCityPaths = new Set();
  await Promise.all(
    CITY_LANDING_SLUGS.map(async (slug) => {
      const name = CITY_LANDING_DEFAULTS[slug]?.name || slug;
      if (!cityIsIndexable(await getCityStats(name), name)) hiddenCityPaths.add(cityPath(slug));
    })
  );
  const staticPageEntries = STATIC_PAGE_PATHS.filter((path) => !isRedirectSourcePath(path) && !hiddenCityPaths.has(path)).map((path) =>
    toEntry(
      headers,
      path,
      staticPageLastmod(path, lastmodCtx),
      path === "/" ? "daily" : "weekly",
      path === "/" ? 1 : 0.8
    )
  );

  const cmsPageEntries = cmsPages
    .filter((page) => {
      const slug = String(page.slug || "").trim().toLowerCase();
      return (
        slug &&
        !RESERVED_PAGE_SLUGS.has(slug) &&
        !productSlugSet.has(slug) &&
        !isRedirectSourcePath(`/${slug}`)
      );
    })
    .map((page) =>
      toEntry(headers, `/${page.slug}`, safeLastModDate(page.updatedAt, page.createdAt), "monthly", 0.5)
    );

  // Original data page: only once the owner has published it.
  if (await insightsPublished()) {
    staticPageEntries.push(toEntry(headers, INSIGHTS_PATH, new Date().toISOString(), "weekly", 0.7));
  }
  const pageEntries = [...staticPageEntries, ...cmsPageEntries];

  const blogEntries = blogPosts
    .filter((post) => post.slug && !isRedirectSourcePath(`/blogs/${post.slug}`))
    .map((post) =>
      toEntry(
        headers,
        `/blogs/${post.slug}`,
        safeLastModDate(post.contentUpdatedAt, post.publishedAt, post.updatedAt, post.createdAt),
        "weekly",
        0.6
      )
    );

  return {
    siteUrl,
    entries: {
      products: productEntries,
      "per-car": perCarEntries,
      categories: categoryEntries,
      cars: carEntries,
      pages: pageEntries,
      blog: blogEntries,
    },
  };
}

export async function getProductSitemapEntries(headers, _siteId, chunkIndex = 0) {
  const ctx = await fetchSitemapContext(headers);
  return paginateEntries(ctx.entries.products, chunkIndex);
}

/** Image sitemap rows — one primary photo per eligible PDP (Google Images). */
export async function getImageSitemapEntries(headers, _siteId, chunkIndex = 0) {
  const siteUrl = absoluteUrl("/", { headers }).replace(/\/+$/, "");
  await dbConnect();
  const products = await loadSitemapProducts(`${SITEMAP_PRODUCT_FIELDS} name`);
  const rows = (products || [])
    .filter(isSitemapEligibleProduct)
    .map((p) => {
      const img = resolvePrimaryProductImageUrl(p, { siteUrl });
      if (!img) return null;
      const title = displayProductName(p.name) || p.slug;
      return {
        loc: `${siteUrl}/${p.slug}`,
        lastmod: safeLastModDate(p.updatedAt, p.createdAt),
        images: [{ loc: img, title, caption: title }],
      };
    })
    .filter(Boolean);
  return paginateEntries(rows, chunkIndex);
}

export async function getCategorySitemapEntries(headers, _siteId, chunkIndex = 0) {
  const ctx = await fetchSitemapContext(headers);
  return paginateEntries(ctx.entries.categories, chunkIndex);
}

export async function getCarSitemapEntries(headers, _siteId, chunkIndex = 0) {
  const ctx = await fetchSitemapContext(headers);
  return paginateEntries(ctx.entries.cars, chunkIndex);
}

export async function getPerCarSitemapEntries(headers, _siteId, chunkIndex = 0) {
  const ctx = await fetchSitemapContext(headers);
  return paginateEntries(ctx.entries["per-car"], chunkIndex);
}

export async function getPageSitemapEntries(headers, _siteId, chunkIndex = 0) {
  const ctx = await fetchSitemapContext(headers);
  return paginateEntries(ctx.entries.pages, chunkIndex);
}

export async function getBlogSitemapEntries(headers, _siteId, chunkIndex = 0) {
  const ctx = await fetchSitemapContext(headers);
  return paginateEntries(ctx.entries.blog, chunkIndex);
}

export async function getSitemapIndexEntries(headers) {
  const ctx = await fetchSitemapContext(headers);
  const { siteUrl, entries } = ctx;

  const imageEntries = await getImageSitemapEntries(headers);
  const childSpecs = [
    { id: "products", entries: entries.products },
    { id: "per-car", entries: entries["per-car"] },
    { id: "categories", entries: entries.categories },
    { id: "cars", entries: entries.cars },
    { id: "pages", entries: entries.pages },
    { id: "blog", entries: entries.blog },
    { id: "images", entries: imageEntries },
  ];

  return childSpecs
    .filter((spec) => spec.entries.length > 0)
    .flatMap((spec) => {
      const chunks = Math.ceil(spec.entries.length / MAX_SITEMAP_URLS) || 1;
      const lastmod = spec.entries.reduce((max, e) => {
        if (!e.lastmod) return max;
        const d = e.lastmod instanceof Date ? e.lastmod : new Date(e.lastmod);
        if (Number.isNaN(d.getTime())) return max;
        return !max || d > max ? d : max;
      }, null);

      if (chunks <= 1) {
        return [{ loc: `${siteUrl}/sitemap-${spec.id}.xml`, lastmod }];
      }
      return Array.from({ length: chunks }, (_, i) => ({
        loc: `${siteUrl}/sitemap-${spec.id}-${i + 1}.xml`,
        lastmod,
      }));
    });
}
