import { withListingPageMetadata } from "@/lib/listingQuery";
import { dbConnect } from "@/lib/db";
import { CarFitSelector } from "@/components/store/CarFitSelector";
import { loadShopByCarIndex } from "@/lib/vehiclePageData";
import { notFound } from "next/navigation";
import { ShopListingLayout } from "@/components/store/ShopListingLayout";
import { fetchProductsServer } from "@/lib/serverProductFetch";
import { buildPageMetadata } from "@/lib/pageMetadata";
import { withSafeMetadata } from "@/lib/safeMetadata";
import { safeJsonLd } from "@/lib/safeJsonLd";
import { listingCanonicalPath, listingMetadata, parseListingSearchParams } from "@/lib/listingQuery";
import { breadcrumbJsonLd, collectionPageJsonLd } from "@/lib/seo/jsonld";

export const dynamic = "force-dynamic";

export const generateMetadata = withSafeMetadata(withListingPageMetadata(async function shopMetadata({ searchParams }) {
  const listing = parseListingSearchParams(await searchParams);
  const title = listing.q
    ? `Results for “${listing.q}”`
    : listing.sale || listing.deals
      ? "Hot Deals"
      : "Shop Car Accessories in Pakistan";
  // 140–155 chars (T1).
  const description =
    "Shop car accessories in Pakistan — body kits, LED lights, carbon fiber, floor mats and interior upgrades. Filter by car make. Cash on Delivery nationwide.";
  const listingSeo = listingMetadata("/shop", listing);
  const base = buildPageMetadata({
    title,
    description,
    path: listingCanonicalPath("/shop", listing),
    noIndex: listingSeo.robots.index === false,
  });
  return {
    ...base,
    robots: listingSeo.robots,
    alternates: listingSeo.alternates,
    openGraph: {
      ...base.openGraph,
      url: listingSeo.alternates.canonical,
    },
  };
}));

export default async function ShopPage({ searchParams }) {
  const listing = parseListingSearchParams(await searchParams);
  const [{ products, total, totalPages, searchMatch, correctedQuery }, carIndex] = await Promise.all([
    fetchProductsServer({ listing }),
    (async () => {
      await dbConnect();
      return JSON.parse(JSON.stringify(await loadShopByCarIndex()));
    })().catch(() => []),
  ]);
  if (listing.page > Math.max(1, Number(totalPages) || 1)) notFound();

  const breadcrumbLd = breadcrumbJsonLd([
    { name: "Home", url: "/" },
    { name: "Shop", url: "/shop" },
  ]);
  const collectionLd = collectionPageJsonLd({
    name: listing.q
      ? `Search: ${listing.q}`
      : listing.sale || listing.deals
        ? "Hot Deals"
        : "Shop All Car Accessories",
    description:
      "Browse car accessories in Pakistan. Filter by category, brand and car make. COD on eligible items, delivery across Pakistan from CrazzyCars.pk.",
    url: listingCanonicalPath("/shop", listing),
    products,
    numberOfItems: total,
    breadcrumb: breadcrumbLd,
  });

  return (
    <div className="min-h-screen bg-[#F8F8F8]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(collectionLd) }}
      />
      {/* Someone who searched wants the results first; the car picker stays on the open shop page. */}
      {listing.q ? null : (
        <div style={{ paddingTop: 16 }}>
          <CarFitSelector vehicles={carIndex} action="/cars/go" />
        </div>
      )}
      <ShopListingLayout
        pathname="/shop"
        listing={listing}
        products={products}
        total={total}
        totalPages={totalPages}
        searchMatch={searchMatch}
        correctedQuery={correctedQuery}
      />
    </div>
  );
}
