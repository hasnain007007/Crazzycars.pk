import { PageJsonLd } from "@/components/seo/PageJsonLd";
import { withQuickWinMetadata } from "@/lib/seo/quickWinSeo";
import { ProductExtras } from "@/components/store/ProductExtras";
import { getPublicStoreSettings } from "@/lib/serverSettings";
import { PRODUCT_CHOICE_SELECT } from "@/lib/productChoiceSelect";
import { cache } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { ProductDetailMedico } from "@/components/store/ProductDetailMedico";
import { InternalBlogLinks } from "@/components/store/InternalBlogLinks";
import nextDynamic from "next/dynamic";
import { DetailNeighborNav } from "@/components/store/DetailNeighborNav";
import { loadCmsPageNeighbors, loadProductNeighbors } from "@/lib/storeNeighborLoaders";
import { sanitizePageHtml } from "@/lib/sanitizeHtml";

const PageView = nextDynamic(() => import("@/components/store/PageView"), { ssr: true });
import { blogsForProduct } from "@/lib/seo/blogInternalLinks.mjs";
import { dbConnect } from "@/lib/db";
import { ensureLiveLinkTargets } from "@/lib/liveLinkTargetsServer";
import Product from "@/lib/models/Product.model";
import { loadVehicleBySlug } from "@/lib/vehiclePageData";
import { buildVehiclePageProductFilter } from "@/lib/productVehicleQuery";
import { WEBSITE_PRODUCT_FILTER } from "@/lib/productVisibility";
import { ProductRelatedLinks } from "@/components/store/ProductRelatedLinks";
import { pickSameStyle, sameStyleSlugFilter } from "@/lib/styleFamily.mjs";
import Page from "@/lib/models/Page.model";
import { loadStoreCategoryDetail } from "@/lib/storeCategoryData";
import { resolveCategoryHandle } from "@/lib/resolveCategoryHandle";
import { resolveLegacyDestination } from "@/lib/categoryHandleAliases";
import { findExistingVehicleSlug } from "@/lib/vehiclePageData";
import { serializeStoreProductDetail, serializeStoreProductSummary } from "@/lib/storeSerialize";
import { getSiteUrl } from "@/lib/siteUrl";
import {
  findActiveProductBySlugParam,
  findUnavailableProductBySlugParam,
} from "@/lib/resolveProductSlug";
import { resolveFlatProductFallback } from "@/lib/productFallbackRedirects.mjs";
import { resolveDeletedFlatSlug } from "@/lib/deletedUrlRedirects.mjs";
import { resolveTier3RedirectPath } from "@/lib/seo/tier3Redirects.mjs";
import {
  allowInternalSeoLink,
  carSlugFromProductSlug,
  isFullSeoStyle,
  resolveStyleKey,
  robotsForProduct,
  shouldDelistFromDiscovery,
  tierForCarSlug,
} from "@/lib/seo/carTierPolicy";
import { buildPerCarTitleH1 } from "@/lib/seo/perCarTitle";
import {
  completeTheSetCandidateSlugs,
  isBatmanMainProduct,
  styleKeyForBatmanMain,
} from "@/lib/seo/batmanInternalLinks";
import { parentSlugForStyleKey } from "@/config/carTiers";
import { ChooseYourCarGrid } from "@/components/store/ChooseYourCarGrid";
import { resolveInactiveProductRedirect } from "@/lib/inactiveProductRedirect";
import { ogCardVersion } from "@/lib/ogCardUrl";
import {
  galleryImageUrl1200Existing,
  galleryImageUrlExisting,
  localMediaSrcSetExisting,
  pdpImageUrlExisting,
} from "@/lib/resolveLocalMedia";
import {
  productHasExternalCanonical,
  productHasRealImage,
  resolveProductImageUrls,
  resolvePrimaryProductImageUrl,
} from "@/lib/productImages";
import {
  productJsonLd as buildProductJsonLd,
  breadcrumbJsonLd as buildBreadcrumbJsonLd,
  isCompleteProductJsonLd,
  isGenuineReview,
  customerReviewsForSchema,
} from "@/lib/seo/jsonld";
import { buildBrandedAbsoluteTitle } from "@/lib/seo/brandedTitle";
import { withSafeMetadata } from "@/lib/safeMetadata";
import { safeJsonLd } from "@/lib/safeJsonLd";
import Review from "@/lib/models/Review.model";
import {
  buildProductKeywordFaqs,
  faqPageJsonLd,
} from "@/lib/seo/keywordStrategyFaqs";
import { FaqSection } from "@/components/store/FaqSection";
import { resolveProductCarLinks } from "@/lib/seo/resolveProductCarLinks";
import { filterLiveCarLinks } from "@/lib/seo/liveCarLinks";
import { productSeoDescription, productSeoTitle } from "@/lib/seo/productSeoMeta";
import { displayProductName } from "@/lib/displayProductName";
import { isBodyKitProduct, productAllowsCod } from "@/lib/codEligibility";
import { scrubPaymentClaims } from "@/lib/paymentCopy";
import { BRAND_NAME, withBrandTitleSuffix } from "@/lib/brand";
import { unitsSoldRecently } from "@/lib/productSalesCount";
import { toPlainText } from "@/lib/sanitizeHtml";
import { productIsBulkyForShipping } from "@/lib/bulkyShipping.js";
import { PK_OG_LOCALE, pakistanAlternates } from "@/lib/seo/pakistanAlternates";
import {
  getPageSeoOverride,
  PRODUCT_CONTENT_OVERRIDES,
  PRODUCT_FAQ_OVERRIDES,
  PRODUCT_H1_OVERRIDES,
  PRODUCT_NAME_OVERRIDES,
} from "@/lib/seo/gscAudit2026-10.mjs";
import { stripEmbeddedFaqHtml } from "@/lib/seo/stripEmbeddedFaqHtml";

const BRAND = BRAND_NAME;

/**
 * ISR for product / CMS pages. Category slugs 308 to /categories/:slug.
 * 300s: catalog HTML can be edge-cached; admin revalidate webhook still purges.
 */
export const revalidate = 300;

const BASE_URL = getSiteUrl();

function stripHtml(s) {
  return String(s || "").replace(/<[^>]*>/g, "");
}

function buildProductSeoTitle({ name, metaTitle, slug }) {
  return productSeoTitle({
    name,
    metaTitle,
    override: getPageSeoOverride(`/${String(slug || "").trim()}`),
  });
}

function querySuffix(searchParams) {
  if (!searchParams) return "";
  const params = new URLSearchParams();
  const entries =
    typeof searchParams.entries === "function"
      ? [...searchParams.entries()]
      : Object.entries(searchParams);
  for (const [key, value] of entries) {
    if (value == null || value === "") continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item != null && item !== "") params.append(key, String(item));
      }
    } else {
      params.append(key, String(value));
    }
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

function redirectWithQuery(to, searchParams) {
  const suffix = querySuffix(searchParams);
  permanentRedirect(suffix && !String(to).includes("?") ? `${to}${suffix}` : to);
}

function relatedFromRecommended(product) {
  const self = String(product?._id || product?.id || "");
  const recs = Array.isArray(product?.recommendedProducts) ? product.recommendedProducts : [];
  return recs.filter((row) => {
    if (!row || typeof row !== "object" || !row.slug) return false;
    if (String(row.status || "active").toLowerCase() !== "active") return false;
    const id = String(row._id || row.id || "");
    return !self || id !== self;
  });
}

/**
 * Crawlable link lists: Complete the set, Same style (T1+T2 + main), More for your car,
 * Choose your car (mains only), category siblings.
 */
async function loadRelatedLinks(product, carLinks) {
  const notSelf = { _id: { $ne: product._id } };
  const out = {
    completeTheSet: [],
    sameStyleProducts: [],
    chooseYourCar: [],
    car: null,
    carProducts: [],
    category: null,
    categoryProducts: [],
  };
  try {
    const setSlugs = completeTheSetCandidateSlugs(product.slug);
    if (setSlugs.length) {
      const rows = await Product.find({
        ...WEBSITE_PRODUCT_FILTER,
        slug: { $in: setSlugs },
        ...notSelf,
      })
        .select("name slug primaryCarSlug")
        .lean();
      out.completeTheSet = rows.filter((p) => allowInternalSeoLink(p));
    }

    const styleSlug = sameStyleSlugFilter(product.slug);
    if (styleSlug) {
      const rows = await Product.find({ ...WEBSITE_PRODUCT_FILTER, slug: styleSlug, ...notSelf })
        .select("name slug primaryCarSlug")
        .sort({ featured: -1, createdAt: -1 })
        .limit(40)
        .lean();
      const siblings = pickSameStyle(product.slug, rows).filter((p) => allowInternalSeoLink(p));
      const styleKey = resolveStyleKey(product.slug);
      const parent = parentSlugForStyleKey(styleKey);
      if (parent && parent !== product.slug) {
        const main = await Product.findOne({ ...WEBSITE_PRODUCT_FILTER, slug: parent })
          .select("name slug")
          .lean();
        if (main && !siblings.some((s) => s.slug === main.slug)) siblings.push(main);
      }
      out.sameStyleProducts = siblings.slice(0, 12);
    }

    if (isBatmanMainProduct(product)) {
      const mainStyleKey = styleKeyForBatmanMain(product.slug);
      const filter = mainStyleKey
        ? { $regex: `-${mainStyleKey.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$` }
        : sameStyleSlugFilter(product.slug);
      if (filter) {
        const rows = await Product.find({ ...WEBSITE_PRODUCT_FILTER, slug: filter, ...notSelf })
          .select("name slug primaryCarSlug")
          .sort({ name: 1 })
          .limit(80)
          .lean();
        out.chooseYourCar = rows.filter((p) => {
          if (!allowInternalSeoLink(p)) return false;
          return (
            tierForCarSlug(p.primaryCarSlug || carSlugFromProductSlug(p.slug), {
              defaultUnlisted: null,
            }) === 1
          );
        });
      }
    }

    const firstCar = (carLinks || []).find((c) => c?.slug);
    if (firstCar) {
      const vehicle = await loadVehicleBySlug(firstCar.slug);
      if (vehicle) {
        out.car = { slug: vehicle.slug, label: vehicle.displayName || firstCar.label };
        const carRows = await Product.find({ $and: [buildVehiclePageProductFilter(vehicle), notSelf] })
          .select("name slug primaryCarSlug")
          .sort({ featured: -1, createdAt: -1 })
          .limit(16)
          .lean();
        out.carProducts = carRows.filter((p) => !shouldDelistFromDiscovery(p)).slice(0, 8);
      }
    }
    const cat = (product.categories || []).find((c) => c && typeof c === "object" && c.slug);
    if (cat?._id) {
      out.category = { slug: cat.slug, name: cat.name };
      const carSlugs = new Set(out.carProducts.map((p) => p.slug));
      const rows = await Product.find({ ...WEBSITE_PRODUCT_FILTER, categories: cat._id, ...notSelf })
        .select("name slug primaryCarSlug")
        .sort({ featured: -1, createdAt: -1 })
        .limit(24)
        .lean();
      for (const p of out.sameStyleProducts) carSlugs.add(p.slug);
      out.categoryProducts = rows
        .filter((p) => !carSlugs.has(p.slug) && !shouldDelistFromDiscovery(p))
        .slice(0, 8);
    }
  } catch (e) {
    console.error("loadRelatedLinks:", e);
  }
  return JSON.parse(JSON.stringify(out));
}

async function loadRelatedProducts(product) {
  try {
    const curated = relatedFromRecommended(product);
    if (curated.length) {
      return JSON.parse(
        JSON.stringify(
          curated.map((row) => serializeStoreProductSummary(row, { leanCard: true, maxImages: 2 }))
        )
      );
    }

    const styleKey = resolveStyleKey(product.slug);
    const carSlug =
      String(product.primaryCarSlug || "").trim() || carSlugFromProductSlug(product.slug);
    // Per-car Batman (and other full-SEO) pages: same-car YMAL.
    if (isFullSeoStyle(styleKey) && carSlug && !isBatmanMainProduct(product)) {
      const vehicle = await loadVehicleBySlug(carSlug);
      if (vehicle) {
        const rows = await Product.find({
          $and: [
            buildVehiclePageProductFilter(vehicle),
            { _id: { $ne: product._id } },
          ],
        })
          .select(
            `name slug media pricing inventory featured newArrival categories rating averageRating ratingAverage reviewCount totalReviews numReviews shortDescription articleNo createdAt tags primaryCarSlug ${PRODUCT_CHOICE_SELECT}`
          )
          .populate("categories", "name slug")
          .sort({ featured: -1, createdAt: -1 })
          .limit(12)
          .lean();
        const kept = rows.filter((p) => !shouldDelistFromDiscovery(p)).slice(0, 6);
        if (kept.length) {
          return JSON.parse(
            JSON.stringify(
              kept.map((row) => serializeStoreProductSummary(row, { leanCard: true, maxImages: 2 }))
            )
          );
        }
      }
    }

    const categoryIds = (product?.categories || [])
      .map((c) => {
        if (c == null) return null;
        if (typeof c === "object" && c._id) return c._id;
        return c;
      })
      .filter(Boolean);

    const filter = {
      status: "active",
      securityHold: { $ne: true },
      _id: { $ne: product._id },
    };
    if (categoryIds.length) {
      filter.categories = { $in: categoryIds };
    }

    const rows = await Product.find(filter)
      .select(
        `name slug media pricing inventory featured newArrival categories rating averageRating ratingAverage reviewCount totalReviews numReviews shortDescription articleNo createdAt tags ${PRODUCT_CHOICE_SELECT}`
      )
      .populate("categories", "name slug")
      .sort({ featured: -1, createdAt: -1 })
      .limit(12)
      .lean();

    const kept = rows.filter((p) => !shouldDelistFromDiscovery(p)).slice(0, 6);

    return JSON.parse(
      JSON.stringify(
        kept.map((row) => serializeStoreProductSummary(row, { leanCard: true, maxImages: 2 }))
      )
    );
  } catch (err) {
    console.error("[loadRelatedProducts]", err?.message || err);
    return [];
  }
}

/**
 * One Mongo load per request — shared by generateMetadata + page via React.cache.
 */
const loadContent = cache(async (slug) => {
  await dbConnect();
  // Description HTML drops links to dead car hubs / unpublished posts (lib/contentLinks).
  await ensureLiveLinkTargets();
  const slugStr = String(slug || "").trim();

  const deletedDest = resolveDeletedFlatSlug(slugStr);
  if (deletedDest) {
    return { type: "redirect", to: deletedDest };
  }
  const tier3Dest = resolveTier3RedirectPath(`/${slugStr}`);
  if (tier3Dest) {
    return { type: "redirect", to: tier3Dest };
  }

  // Exact slug first (fast path).
  let product = await Product.findOne({
    slug: slugStr,
    status: "active",
    securityHold: { $ne: true },
  })
    .select(
      "name slug articleNo media pricing inventory inventorySourceProductId status simpleVariations variationCombinations featured newArrival categories variationTypes variationOptions variants shortDescription longDescription features addOns recommendedProducts onCarPreviews customSizing specifications seo metaTitle metaDescription averageRating ratingAverage rating reviewCount totalReviews numReviews isUniversal isBulky advancePercentRequired codEnabled compatibleVehicles compatibleCars vehicleCompatibility sharedFittingInventory primaryCarSlug"
    )
    .populate("categories", "name slug")
    .populate("compatibleVehicles", "slug displayName make model yearFrom yearTo")
    .populate({
      path: "inventorySourceProductId",
      select: "inventory articleNo slug name status",
    })
    .populate({
      path: "recommendedProducts",
      match: { status: "active", securityHold: { $ne: true } },
      select:
        "name slug status media pricing inventory featured newArrival categories articleNo simpleVariations variationCombinations tags shortDescription",
      populate: { path: "categories", select: "name slug" },
    })
    .lean();

  // Meta / Shopify-era handles often omit the `-crazzycars-pk` suffix.
  if (!product) {
    const legacy = await findActiveProductBySlugParam(slugStr);
    if (legacy?.slug && legacy.slug !== slugStr) {
      return { type: "redirect", to: `/${legacy.slug}` };
    }
    if (legacy?.slug) {
      product = await Product.findOne({
        slug: legacy.slug,
        status: "active",
        securityHold: { $ne: true },
      })
        .select(
          "name slug articleNo media pricing inventory inventorySourceProductId status simpleVariations variationCombinations featured newArrival categories variationTypes variationOptions variants shortDescription longDescription features addOns recommendedProducts onCarPreviews customSizing specifications seo metaTitle metaDescription averageRating ratingAverage rating reviewCount totalReviews numReviews isUniversal isBulky advancePercentRequired codEnabled compatibleVehicles compatibleCars vehicleCompatibility sharedFittingInventory primaryCarSlug"
        )
        .populate("categories", "name slug")
        .populate("compatibleVehicles", "slug displayName make model yearFrom yearTo")
        .populate({
          path: "inventorySourceProductId",
          select: "inventory articleNo slug name status",
        })
        .populate({
          path: "recommendedProducts",
          match: { status: "active", securityHold: { $ne: true } },
          select:
            "name slug status media pricing inventory featured newArrival categories articleNo simpleVariations variationCombinations tags shortDescription",
          populate: { path: "categories", select: "name slug" },
        })
        .lean();
    }
  }

  if (product?.inventorySourceProductId && typeof product.inventorySourceProductId === "object") {
    product.inventorySourceProduct = product.inventorySourceProductId;
  }

  if (product) {
    if (product.slug && product.slug !== slugStr) {
      return { type: "redirect", to: `/${product.slug}` };
    }
    const relatedProducts = await loadRelatedProducts(product);
    let carLinks = [];
    try {
      // Drop /cars/* hubs that 404 (inactive vehicle or no products on the hub).
      carLinks = await filterLiveCarLinks(await resolveProductCarLinks(product));
    } catch (e) {
      console.error("resolveProductCarLinks:", e);
    }
    const relatedLinks = await loadRelatedLinks(product, carLinks);
    return {
      type: "product",
      data: serializeStoreProductDetail(product),
      relatedProducts,
      carLinks,
      relatedLinks,
    };
  }

  const page = await Page.findOne({
    slug: slugStr,
    status: "published",
  }).lean();

  if (page) {
    return {
      type: "page",
      data: JSON.parse(JSON.stringify(page)),
    };
  }

  const catDetail = await loadStoreCategoryDetail(slugStr);
  if (catDetail) {
    const catSlug = catDetail.category?.slug || slugStr;
    return { type: "redirect", to: `/categories/${catSlug}` };
  }

  const aliasedCategory = await resolveCategoryHandle(slugStr);
  if (aliasedCategory) {
    return { type: "redirect", to: `/categories/${aliasedCategory}` };
  }

  const productFallback = resolveFlatProductFallback(slugStr);
  if (productFallback) {
    return { type: "redirect", to: productFallback };
  }

  // Soft-deleted / inactive catalogue row → category (or car / home), never soft-404.
  try {
    const gone = await findUnavailableProductBySlugParam(slugStr);
    if (gone?._id) {
      const full = await Product.findOne({ _id: gone._id, status: "inactive" })
        .select("name slug categories compatibleVehicles redirectTo primaryCategorySlug primaryCarSlug carSlug seo")
        .populate("categories", "name slug")
        .populate("compatibleVehicles", "slug")
        .lean();
      if (full) {
        return { type: "redirect", to: resolveInactiveProductRedirect(full) };
      }
    }
  } catch (err) {
    console.error("[loadContent] inactive redirect:", err?.message || err);
  }

  const vehicleSlug = await findExistingVehicleSlug(slugStr);
  if (vehicleSlug) {
    return { type: "redirect", to: `/cars/${vehicleSlug}` };
  }

  const legacy = resolveLegacyDestination(slugStr);
  if (legacy && legacy !== `/${slugStr}`) {
    return { type: "redirect", to: legacy };
  }

  return null;
});

export const generateMetadata = withSafeMetadata(withQuickWinMetadata(async function buildSlugMetadata({
  params,
  searchParams,
}) {
  const { slug } = await params;
  const slugStr = String(slug || "").trim();
  const content = await loadContent(slugStr);
  if (!content) notFound();
  if (content.type === "redirect") {
    redirectWithQuery(content.to, await searchParams);
  }
  const canonical = `${BASE_URL}/${content.type === "product" ? content.data.slug : slugStr}`;

  if (content.type === "product") {
    const p = content.data;
    const slugKey = p.slug || slugStr;
    const perCar = buildPerCarTitleH1(p);
    const title =
      perCar?.title ||
      buildProductSeoTitle({
        name: p.name,
        metaTitle: p.seo?.metaTitle || p.metaTitle,
        slug: slugKey,
      });
    const seoOverride = getPageSeoOverride(`/${slugKey}`);
    const contentOverride = PRODUCT_CONTENT_OVERRIDES[slugKey] || null;
    const displayName =
      perCar?.h1 || PRODUCT_H1_OVERRIDES[slugKey] || displayProductName(p.name);
    // S6 override meta wins when present; else product SEO / content.
    const description = productSeoDescription({
      metaDescription: String(p.seo?.metaDescription || p.metaDescription || "").replace(/\bButto\b/g, "Button"),
      override: seoOverride,
      fallbacks: [
        stripHtml(contentOverride?.shortDescription || p.shortDescription || "").slice(0, 160),
        stripHtml(contentOverride?.descriptionHtml || p.longDescription || "").slice(0, 160),
        `Buy ${displayName} at ${BRAND}. Delivery across Pakistan.`,
      ],
      // Prepaid products: no COD wording even if stored in the meta text.
      transform: (t) => scrubPaymentClaims(t, productAllowsCod(p)),
    });
    const keywords = Array.isArray(p.seo?.metaKeywords)
      ? p.seo.metaKeywords.map((k) => String(k || "").trim()).filter(Boolean)
      : [];
    const mainImgRaw =
      resolvePrimaryProductImageUrl(p) ||
      p.media?.images?.find((i) => i?.isMain)?.url ||
      p.media?.images?.[0]?.url;
    // OG/Twitter: prefer master on disk (original → -400 → -sm). Never point at a 404.
    const mainImg = mainImgRaw ? pdpImageUrlExisting(mainImgRaw) : "";
    const ogAlt = contentOverride?.imageAlt || displayName;
    // Branded JPEG share card (photo + name + price). `v` changes with price/photo so
    // WhatsApp/Facebook re-fetch instead of showing a stale price.
    const ogCardUrl = mainImg
      ? `${BASE_URL}/og/p/${slugKey}.jpg?v=${ogCardVersion(p.price, p.salePrice, p.regularPrice, p.pricing?.salePrice, p.pricing?.regularPrice, mainImgRaw)}`
      : "";

    const robotsRaw = String(p.seo?.robots || "").toLowerCase();
    const noPhoto = !productHasRealImage(p);
    const externalCanon = productHasExternalCanonical(p);
    const tierRobots = robotsForProduct(p);
    const noindex =
      robotsRaw.includes("noindex") ||
      p.seo?.excludeFromSitemap === true ||
      noPhoto ||
      externalCanon ||
      tierRobots?.index === false;
    // Self-canonical always for live PDPs (never point per-car → main).
    // Tier robots: Batman T1 index/follow; T2 noindex,follow; weak T1 noindex.
    const offerPrice = Number(
      p.pricing?.salePrice > 0 &&
        (!p.pricing?.regularPrice || p.pricing.salePrice < p.pricing.regularPrice)
        ? p.pricing.salePrice
        : p.pricing?.regularPrice || p.salePrice || p.regularPrice || p.price || 0
    );
    const stockQty = Number(p.inventory?.quantity ?? p.stock ?? 0);
    const trackInv = p.inventory?.trackInventory !== false;
    const inStock =
      p.inventory?.allowBackorder === true ||
      !trackInv ||
      stockQty > 0 ||
      (Array.isArray(p.variationCombinations) &&
        p.variationCombinations.some((c) => Number(c?.stock) > 0));
    return {
      title: { absolute: title },
      description,
      ...(keywords.length ? { keywords } : {}),
      alternates: pakistanAlternates(canonical),
      ...(noindex
        ? { robots: { index: false, follow: true } }
        : tierRobots?.index === true
          ? { robots: { index: true, follow: true } }
          : {}),
      openGraph: {
        title: title,
        description,
        // Next.js metadata only allows website|article|profile|… — not OG "product".
        // Emit og:type=product via <meta> in the page body (see Product page JSX).
        type: "website",
        locale: PK_OG_LOCALE,
        url: canonical,
        siteName: BRAND_NAME,
        images: ogCardUrl ? [{ url: ogCardUrl, width: 1200, height: 630, alt: ogAlt }] : [],
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: ogCardUrl ? [ogCardUrl] : [],
      },
      other: {
        "product:brand": BRAND_NAME,
        ...(Number.isFinite(offerPrice) && offerPrice > 0
          ? {
              "product:price:amount": String(Math.round(offerPrice)),
              "product:price:currency": "PKR",
            }
          : {}),
        "product:availability": inStock
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
        "geo.region": "PK-PB",
        "geo.placename": "Gujranwala",
      },
    };
  }

  const page = content.data;
  const pageTitleMeta = buildBrandedAbsoluteTitle(
    (page.seo?.metaTitle || "").trim() || page.title,
    { brand: BRAND }
  );
  const pageTitle = pageTitleMeta.absolute;
  const pageDesc = page.seo?.metaDescription || "";
  const pageOg =
    page.seo?.ogImage ||
    page.featuredImage?.url ||
    page.image?.url ||
    `${BASE_URL}/crazzycars-og-banner.jpg`;
  const pageOgAbs = /^https?:\/\//i.test(pageOg) ? pageOg : `${BASE_URL}${pageOg.startsWith("/") ? "" : "/"}${pageOg}`;
  const usingDefaultOg = pageOgAbs === `${BASE_URL}/crazzycars-og-banner.jpg`;
  return {
    title: pageTitleMeta,
    description: pageDesc,
    alternates: {
      canonical: page.seo?.canonical || `${BASE_URL}/${slugStr}`,
    },
    openGraph: {
      title: pageTitle,
      description: pageDesc,
      type: "website",
      url: `${BASE_URL}/${slugStr}`,
      siteName: BRAND,
      images: [
        {
          url: pageOgAbs,
          width: 1200,
          height: usingDefaultOg ? 675 : 630,
          ...(usingDefaultOg ? { type: "image/jpeg" } : {}),
          alt: pageTitle,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: pageTitle,
      description: pageDesc,
      images: [pageOgAbs],
    },
  };
}, async ({ params }) => `/${String((await params)?.slug || "").toLowerCase()}`));

function toProductLd(product, reviews = []) {
  const images = resolveProductImageUrls(product);
  const price = Number(
    product.isOnSale && product.salePrice
      ? product.salePrice
      : product.price || product.regularPrice || product.pricing?.salePrice || product.pricing?.regularPrice || 0
  );
  const stock = Number(product.inventory?.quantity ?? product.stock ?? (product.inStock === false ? 0 : 1));
  const genuine = customerReviewsForSchema(reviews);
  const slugKey = String(product?.slug || "").trim();
  const contentOverride = PRODUCT_CONTENT_OVERRIDES[slugKey] || null;
  const perCarBody = buildPerCarTitleH1(product);
  const displayName =
    perCarBody?.h1 || PRODUCT_H1_OVERRIDES[slugKey] || displayProductName(product.name);
  const descHtml =
    contentOverride?.descriptionHtml ||
    product.descriptionHtml ||
    product.longDescription ||
    "";
  const shortDesc =
    contentOverride?.shortDescription || product.shortDescription || "";
  const seoMeta = getPageSeoOverride(`/${slugKey}`)?.meta || "";
  const rawMediaImages = Array.isArray(product.media?.images) ? product.media.images : [];
  return buildProductJsonLd({
    name: displayName,
    slug: product.slug,
    urlPath: `/${product.slug}`,
    images,
    media: {
      images: images.map((url) => {
        const raw = rawMediaImages.find((im) => String(im?.url || "") === url) || {};
        return {
          url,
          isMain: url === images[0],
          isPlaceholder: raw.isPlaceholder === true || /-placeholder(\.|-)/i.test(url),
        };
      }),
    },
    seo: product.seo || {},
    longDescription: descHtml,
    descriptionHtml: descHtml,
    shortDescription: toPlainText(shortDesc),
    metaDescription:
      seoMeta ||
      String(product.metaDescription || product.seo?.metaDescription || "").replace(
        /\bButto\b/g,
        "Button"
      ),
    specifications: product.specifications,
    features: contentOverride?.features || product.features,
    sku: product.articleNo || product.inventory?.sku,
    articleNo: product.articleNo,
    ean: product.ean,
    partNumber: product.partNumber,
    mpn: product.partNumber || product.articleNo,
    brand: BRAND,
    vendor: product.vendor,
    condition: product.condition || "new",
    categories: product.categories,
    salePrice: price,
    price,
    stock,
    isBulky: product.isBulky === true,
    trackInventory: product.trackInventory ?? product.inventory?.trackInventory,
    allowBackorder: product.allowBackorder ?? product.inventory?.allowBackorder,
    compatibleCars: product.compatibleCars,
    vehicleCompatibility: product.vehicleCompatibility,
    isUniversal: product.isUniversal,
    reviews: genuine,
  });
}

function toBreadcrumbLd(product) {
  const cat = product.categories?.[0];
  const slugKey = String(product?.slug || "").trim();
  const crumbName =
    buildPerCarTitleH1(product)?.h1 ||
    PRODUCT_H1_OVERRIDES[slugKey] ||
    displayProductName(product.name);
  const items = [{ name: "Home", url: "/" }];
  if (cat?.slug) {
    items.push({ name: cat.name, url: `/categories/${cat.slug}` });
  } else {
    items.push({ name: "Products", url: "/shop" });
  }
  items.push({ name: crumbName, url: `/${product.slug}` });
  return buildBreadcrumbJsonLd(items);
}

export default async function ProductPage({ params, searchParams }) {
  const { slug } = await params;
  const slugStr = String(slug || "").trim();
  if (!slugStr) notFound();
  const content = await loadContent(slugStr);
  if (!content) notFound();
  if (content.type === "redirect") {
    redirectWithQuery(content.to, await searchParams);
  }

  if (content.type === "product") {
    let approvedReviews = [];
    const soldRecently = await unitsSoldRecently(content.data?.id || content.data?._id, 30);
    try {
      await dbConnect();
      const productId = content.data?.id || content.data?._id;
      if (productId) {
        const rows = await Review.find({
          product: productId,
          status: "approved",
          isSeed: { $ne: true },
          orderId: { $exists: true, $nin: [null, ""] },
        })
          .select("reviewer.name rating title body createdAt source status orderId isSeed")
          .sort({ featured: -1, createdAt: -1 })
          .limit(12)
          .lean();
        approvedReviews = rows.filter(isGenuineReview);
      }
    } catch (err) {
      console.error("[product reviews json-ld]", err?.message || err);
    }

    const productLd = (() => {
      try {
        return toProductLd(content.data, approvedReviews);
      } catch (e) {
        console.error("product json-ld:", e);
        return null;
      }
    })();
    // LCP: resolve each gallery URL to an on-disk file. Prefer the master
    // (original → -400 → -sm). Product -sm is often a 200² thumb — do not preload it.
    const productFaqExtras =
      PRODUCT_FAQ_OVERRIDES[String(content.data?.slug || "").trim()] || [];
    const productFaqItems = [
      ...buildProductKeywordFaqs(content.data),
      ...productFaqExtras,
    ];
    const stripLegacyFaqHtml = productFaqItems.length > 0;
    const productForView = (() => {
      let p = content.data;
      if (stripLegacyFaqHtml) {
        const strip = (v) => stripEmbeddedFaqHtml(v);
        p = {
          ...p,
          longDescription: strip(p.longDescription),
          descriptionHtml: strip(p.descriptionHtml),
          shortDescription: strip(p.shortDescription),
        };
      }
      const images = Array.isArray(p?.media?.images) ? p.media.images : [];
      if (!images.length) return p;
      return {
        ...p,
        media: {
          ...p.media,
          images: images.map((img) => {
            const url = String(img?.url || "").trim();
            if (!url) return img;
            // Visible gallery: -1200/-800 only. OG/JSON-LD still use raw/master via other paths.
            // srcSet lists only derivatives that exist on disk (no phantom -800/-1200).
            return {
              ...img,
              url: galleryImageUrlExisting(url),
              _masterUrl: url,
              srcSet: localMediaSrcSetExisting(url, { mode: "gallery" }),
            };
          }),
        },
      };
    })();
    const lcpMain = (() => {
      const img =
        productForView?.media?.images?.find((i) => i?.isMain) ||
        productForView?.media?.images?.[0] ||
        null;
      return img;
    })();
    // Mobile LCP: Next auto-preloads the fetchPriority=high <img> (single early tag).
    // Do NOT also emit an href preload — that duplicated the same URL.
    // Desktop/retina: media-gated -1200 so wide screens get a sharp candidate.
    const lcpHref800 = lcpMain?.url ? String(lcpMain.url).split("?")[0] : "";
    const lcpHref1200 = (() => {
      const master = lcpMain?._masterUrl || lcpMain?.url;
      if (!master) return "";
      const u1200 = galleryImageUrl1200Existing(master);
      const cleaned = u1200 ? String(u1200).split("?")[0] : "";
      return cleaned && cleaned !== lcpHref800 ? cleaned : "";
    })();
    const ssrReviews = approvedReviews.slice(0, 5);
    const productFaqLd = faqPageJsonLd(productFaqItems);
    const productIsBulky = productIsBulkyForShipping(content.data);
    const productIsBodyKit = isBodyKitProduct(content.data);
    const shippingBand = productIsBulky ? "bulky" : productIsBodyKit ? "shop-paid" : "standard";

    return (
      <>
        {/* OG product type — Next.js rejects openGraph.type=product */}
        <meta property="og:type" content="product" />
        <meta property="og:locale" content="en_PK" />
        <meta property="product:brand" content={BRAND_NAME} />
        {(() => {
          const amount = Number(
            content.data?.pricing?.salePrice > 0 &&
              (!content.data?.pricing?.regularPrice ||
                content.data.pricing.salePrice < content.data.pricing.regularPrice)
              ? content.data.pricing.salePrice
              : content.data?.pricing?.regularPrice ||
                  content.data?.salePrice ||
                  content.data?.regularPrice ||
                  content.data?.price ||
                  0
          );
          if (!Number.isFinite(amount) || amount <= 0) return null;
          return (
            <>
              <meta property="product:price:amount" content={String(Math.round(amount))} />
              <meta property="product:price:currency" content="PKR" />
            </>
          );
        })()}
        {lcpHref1200 ? (
          <link
            rel="preload"
            as="image"
            href={lcpHref1200}
            media="(min-width: 768px)"
            fetchPriority="high"
          />
        ) : null}
        {isCompleteProductJsonLd(productLd) ? (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: safeJsonLd(productLd),
            }}
          />
        ) : null}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: (() => {
              try {
                return safeJsonLd(toBreadcrumbLd(content.data));
              } catch (e) {
                console.error("breadcrumb json-ld:", e);
                return "{}";
              }
            })(),
          }}
        />
        {productFaqLd ? (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: safeJsonLd(productFaqLd) }}
          />
        ) : null}
        {ssrReviews.length ? (
          <section id="customer-reviews-ssr" className="sr-only" aria-label="Customer reviews">
            {ssrReviews.map((r, i) => (
              <article key={String(r._id || i)}>
                <h3>{String(r?.title || "Customer review").trim() || "Customer review"}</h3>
                <p>
                  {String(r?.reviewer?.name || "Customer").trim()} — {Number(r?.rating) || 5}/5
                </p>
                <p>{String(r?.body || "").trim()}</p>
              </article>
            ))}
          </section>
        ) : null}
        <div
          data-is-bulky={productIsBulky ? "true" : "false"}
          data-shipping-band={shippingBand}
        >
          <ProductDetailMedico
            product={productForView}
            relatedProducts={content.relatedProducts || []}
            carLinks={content.carLinks || []}
            soldRecently={soldRecently}
            contentOverride={
              PRODUCT_CONTENT_OVERRIDES[String(content.data?.slug || "").trim()] || null
            }
            displayName={
              buildPerCarTitleH1(content.data)?.h1 ||
              PRODUCT_H1_OVERRIDES[String(content.data?.slug || "").trim()] ||
              PRODUCT_NAME_OVERRIDES[String(content.data?.slug || "").trim()] ||
              displayProductName(content.data?.name) ||
              content.data?.name ||
              null
            }
          />
        </div>
        <ProductExtras
          product={content.data}
          price={(() => {
            const pr = content.data?.pricing || {};
            const sale = Number(pr.salePrice) || 0;
            const reg = Number(pr.regularPrice) || Number(content.data?.price) || 0;
            return sale > 0 && (!reg || sale < reg) ? sale : reg;
          })()}
          storePayment={(await getPublicStoreSettings().catch(() => null))?.storePayment || null}
        />
        <FaqSection
          title="Frequently asked questions"
          items={productFaqItems}
        />
        <DetailNeighborNav {...(await loadProductNeighbors(content.data))} />
        <ChooseYourCarGrid items={content.relatedLinks?.chooseYourCar || []} />
        <ProductRelatedLinks {...(content.relatedLinks || {})} />
        <InternalBlogLinks
          title="From the blog"
          links={blogsForProduct({
            name: content.data?.name,
            categorySlugs: (content.data?.categories || [])
              .map((c) => String(c?.slug || c || "").trim())
              .filter(Boolean),
            carSlugs: (content.carLinks || [])
              .map((c) => String(c?.slug || "").trim())
              .filter(Boolean),
          })}
        />
      </>
    );
  }

  if (content.type === "page") {
    const raw = String(content.data?.content || "");
    if (!raw.trim() || /placeholder\s+copy/i.test(raw)) notFound();
    const pageNeighbors = await loadCmsPageNeighbors(content.data, { hrefPrefix: "" });
    const safePage = {
      ...content.data,
      content: sanitizePageHtml(content.data?.content),
    };
    return (
      <>
        <PageJsonLd
          path={`/${slugStr}`}
          name={String(content.data?.title || slugStr)}
          description={String(content.data?.seo?.metaDescription || content.data?.excerpt || "")}
        />
        <PageView page={safePage} slug={slugStr} />
        <DetailNeighborNav {...pageNeighbors} />
      </>
    );
  }

  notFound();
}
