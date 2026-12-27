import { HomePage } from "@/components/store/HomePage";
import { getPublicStoreSettings } from "@/lib/serverSettings";
import { fetchHotDealsServer } from "@/lib/serverHotDeals";
import { fetchBestSellersServer } from "@/lib/serverBestSellers";
import { fetchCarCatalogServer } from "@/lib/serverCarCatalog";
import { buildPageMetadata } from "@/lib/pageMetadata";
import { getBestSellingProducts, getHotDealProducts, isShopifyEnabled } from "@/lib/shopify";
import { dbConnect } from "@/lib/db";
import { fetchCategoryTreeServer } from "@/lib/serverCategoryTree";
import { pickHomepageCategories, serializeHomepageCategory } from "@/lib/homepageCategories";
import Product from "@/lib/models/Product.model";
import { categoryHref } from "@/lib/categories";
import { homeHubCollectionJsonLd, websiteJsonLd } from "@/lib/seo/jsonld";
import { safeJsonLd } from "@/lib/safeJsonLd";
import { getPageSeoOverride } from "@/lib/seo/gscAudit2026-10.mjs";
import { BRAND_NAME } from "@/lib/brand";
import { STORE_NAP } from "@/config/store-nap";

/** First paint: one desktop grid row (5) + a few extras — rest via Show more. */
const HOME_GRID_LIMIT = 10;

export const revalidate = 600;

/** Brand-first homepage title — Google Images / sitelinks site-name signal. ≤60 chars (C3). */
const HOME_TITLE_DEFAULT = "CrazzyCars.pk | Car Accessories in Pakistan";
const homeSeo = getPageSeoOverride("/") || {};
const HOME_TITLE = homeSeo.title || HOME_TITLE_DEFAULT;
const homeMetadataBase = buildPageMetadata({
  // absoluteTitle: brand already leading — do not append "| CrazzyCars.pk" again.
  title: HOME_TITLE,
  description:
    homeSeo.meta ||
    "Buy car accessories online in Pakistan: splitters, body kits, LED lights, carbon fiber and interior accessories. COD on eligible items, nationwide delivery.",
  path: "/",
  absoluteTitle: true,
});
// Point AI tools at the plain-text store summary (/llms.txt).
export const metadata = {
  ...homeMetadataBase,
  alternates: {
    ...(homeMetadataBase.alternates || {}),
    types: { ...(homeMetadataBase.alternates?.types || {}), "text/markdown": "/llms.txt" },
  },
};

export default async function Page() {
  const shopify = isShopifyEnabled();
  // Same per-request cached settings read as the layout.
  const publicSettings = await getPublicStoreSettings().catch(() => null);
  const homepageSettings = publicSettings?.homepageSettings || null;
  const brandStory = publicSettings?.brandStory || null;
  const prepaidPercent =
    Number(publicSettings?.storePayment?.advancePaymentDiscountPercent) || null;
  let bestSellers = [];
  let hotDeals = [];
  let carCatalog = null;
  let activeProductCount = null;
  let homepageCategories = [];

  // Never let a single Mongo/Shopify failure 500 the document — degrade to empty SSR props
  // (client components can still fall back to their own fetches if needed).
  try {
    // Best sellers skip anything already in Hot Deals, so the two rows show different products.
    // Category tree stays in layout (header) only — do not re-embed it in homepage RSC props.
    const dealsThenBest = shopify
      ? Promise.all([getHotDealProducts(HOME_GRID_LIMIT), getBestSellingProducts(HOME_GRID_LIMIT)])
      : fetchHotDealsServer({ filter: "all", limit: HOME_GRID_LIMIT }).then(async (deals) => [
          deals,
          await fetchBestSellersServer({
            limit: HOME_GRID_LIMIT,
            excludeIds: (deals || []).map((d) => d.id || d._id).filter(Boolean),
          }),
        ]);
    let pair;
    let tree = [];
    [pair, carCatalog, activeProductCount, tree] = await Promise.all([
      dealsThenBest,
      fetchCarCatalogServer({ lean: true }),
      (async () => {
        try {
          await dbConnect();
          return await Product.countDocuments({ status: { $regex: /^active$/i } });
        } catch {
          return null;
        }
      })(),
      fetchCategoryTreeServer(),
    ]);
    [hotDeals, bestSellers] = pair;
    homepageCategories = pickHomepageCategories(Array.isArray(tree) ? tree : [])
      .map(serializeHomepageCategory)
      .filter(Boolean);
  } catch (err) {
    console.error("[homepage] SSR data load failed:", err?.message || err);
  }


  const hubItems = [
    { name: "Shop all car accessories", url: "/shop" },
    { name: "Shop by car", url: "/cars" },
    { name: "Browse categories", url: "/categories" },
    { name: "Cash on Delivery", url: "/cash-on-delivery" },
    { name: "Hot deals", url: "/sale" },
    { name: "FAQ", url: "/faq" },
    ...homepageCategories.slice(0, 10).map((c) => ({
      name: c.name,
      url: categoryHref(c.slug),
    })),
    ...(Array.isArray(carCatalog?.popular) ? carCatalog.popular : [])
      .filter((v) => v?.slug)
      .slice(0, 12)
      .map((v) => ({
        name: `${v.make || ""} ${v.model || ""}`.trim() || v.slug,
        url: `/cars/${v.slug}`,
      })),
  ];
  const homeLd = homeHubCollectionJsonLd({
    description:
      "Buy car accessories online in Pakistan — splitters, body kits, LED lights, carbon fiber accessories & more. COD on eligible items.",
    items: hubItems,
  });
  const websiteLd = websiteJsonLd({
    name: BRAND_NAME,
    alternateName: ["CrazzyCars", "Crazzy Cars"],
    sameAs: STORE_NAP.sameAs,
  });

  return (
    <>
      {/* Home-only LCP preloads — must not appear on PDP/category (layout used to leak these). */}
      {/* Same srcset/sizes as the hero <img>, so a sharp phone screen preloads the
          1205 file it will actually use instead of fetching 760 and then 1205. */}
      <link
        rel="preload"
        as="image"
        href="/hero/civic-night-760.webp"
        imageSrcSet="/hero/civic-night-760.webp 760w, /hero/civic-night-1205.webp 1205w"
        imageSizes="100vw"
        media="(max-width: 767px)"
        fetchPriority="high"
      />
      <link
        rel="preload"
        as="image"
        href="/hero/civic-night-1205.webp"
        media="(min-width: 768px)"
        fetchPriority="high"
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(websiteLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(homeLd) }}
      />
      {/* Critical hero CSS + stylesheet defer live in app/layout.js <head>. */}
      <HomePage
        initialBestSellers={bestSellers}
        initialHotDeals={hotDeals}
        initialCarCatalog={carCatalog}
        initialCategories={homepageCategories}
        activeProductCount={activeProductCount}
        homepageSettings={homepageSettings}
        brandStory={brandStory}
        prepaidPercent={prepaidPercent}
      />
    </>
  );
}
