import Link from "next/link";
import { dbConnect } from "@/lib/db";
import { breadcrumbJsonLd } from "@/lib/seo/jsonld";
import { buildPageMetadata } from "@/lib/pageMetadata";
import { getSiteUrl } from "@/lib/siteUrl";
import { loadShopByCarIndex } from "@/lib/vehiclePageData";
import { safeJsonLd } from "@/lib/safeJsonLd";
import { listingHasFacets, parseListingSearchParams } from "@/lib/listingQuery";
import { ROBOTS_INDEX_FOLLOW, ROBOTS_NOINDEX_FOLLOW } from "@/lib/seo/robotsMeta";
import { withSafeMetadata } from "@/lib/safeMetadata";
import { vehicleCardModelLabel } from "@/lib/carCatalogDisplay";
import { VehicleImageFallback } from "@/components/store/VehicleImageFallback";

export const revalidate = 300;

export const generateMetadata = withSafeMetadata(async function carsIndexMetadata({ searchParams }) {
  const listing = parseListingSearchParams(await searchParams);
  const noIndex = listingHasFacets(listing);
  const base = buildPageMetadata({
    title: "Shop Car Accessories by Make & Model",
    // 140–155 chars (T1).
    description:
      "Browse car accessories by make and model — Honda Civic, Toyota Corolla, Suzuki Alto and more. Generation-matched parts with Cash on Delivery across Pakistan.",
    path: "/cars",
    absoluteTitle: true,
    noIndex,
  });
  return {
    ...base,
    // S1: facet/search URLs stay noindex,follow with canonical to clean /cars.
    robots: noIndex ? ROBOTS_NOINDEX_FOLLOW : ROBOTS_INDEX_FOLLOW,
  };
});

function yearLabel(v) {
  const from = v.yearFrom;
  const to = v.yearTo;
  if (!from) return "";
  if (to == null || Number(to) >= new Date().getFullYear()) return `${from}–Present`;
  return `${from}–${to}`;
}

export default async function CarsIndexPage() {
  let vehicles = [];
  try {
    await dbConnect();
    vehicles = await loadShopByCarIndex();
  } catch (err) {
    console.error("[cars index] load failed:", err?.message || err);
  }
  const byMake = new Map();
  for (const v of vehicles) {
    const make = v.make || "Other";
    if (!byMake.has(make)) byMake.set(make, []);
    byMake.get(make).push(v);
  }
  const groups = [...byMake.entries()];

  const site = getSiteUrl();
  const crumbs = breadcrumbJsonLd([
    { name: "Home", url: "/" },
    { name: "Shop by Car", url: "/cars" },
  ]);
  const listLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Shop by Car",
    url: `${site}/cars`,
    description: "Car accessories by make and model in Pakistan.",
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: vehicles.length,
      itemListElement: vehicles.slice(0, 80).map((v, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: `${site}/cars/${v.slug}`,
        name: v.displayName,
      })),
    },
  };

  return (
    <div style={{ background: "#FFFFFF", minHeight: "100vh" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(crumbs) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(listLd) }} />

      <div
        className="cat-index-chrome"
        style={{
          background: "linear-gradient(180deg, #F8F8F8, #FFFFFF)",
          padding: "16px 16px",
          borderBottom: "1px solid #E5E5E5",
        }}
      >
        <div className="mx-auto max-w-7xl">
          <h1
            className="font-heading text-xl font-extrabold uppercase md:text-[32px]"
            style={{ margin: 0, color: "#111111" }}
          >
            Shop by Car
          </h1>
          <p className="mt-1 text-sm text-[#555555]">
            Home / Shop by Car · {vehicles.length} models
          </p>
          <p
            className="mt-3 max-w-3xl text-sm leading-relaxed text-[#374151] md:text-[15px]"
            style={{ marginBottom: 0 }}
          >
            Use Shop by Car to open a generation hub for Pakistani-market makes such as{" "}
            {groups
              .slice(0, 6)
              .map(([make]) => make)
              .join(", ") || "Toyota, Honda, and Suzuki"}
            . Each hub lists only products assigned to that make, model, and year range —
            confirm fitment on the product page before you order. Cash on Delivery is available
            on eligible accessories; body kits stay prepaid. Start with the largest families
            below, or jump straight to your car.
          </p>
        </div>
      </div>

      <div className="store-container mx-auto max-w-7xl px-4 py-6 md:py-10">
        {groups.length === 0 ? (
          <p className="text-sm text-[#6B7280]">
            Vehicle pages will appear here once products are assigned in admin.{" "}
            <Link href="/shop" className="font-semibold text-[#C41E1E] hover:underline">
              Browse the shop →
            </Link>
          </p>
        ) : (
          groups.map(([make, list]) => (
            <section key={make} className="mb-8 md:mb-10">
              <h2 className="font-heading mb-3 text-lg font-bold text-[#111111] md:text-xl">{make}</h2>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 md:gap-4 lg:grid-cols-5">
                {list.map((v) => (
                  <Link
                    key={v.slug}
                    href={`/cars/${v.slug}`}
                    className="group overflow-hidden rounded-xl border border-[#E8E8E8] bg-white transition hover:border-[#C41E1E]/45 hover:shadow-md"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F3F4F6] md:aspect-square">
                      {v.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={v.image}
                          alt={v.displayName}
                          className="h-full w-full object-contain object-center p-2 transition duration-300 group-hover:scale-105"
                          // vehicle photos are square (400 or 800 px)
                          width={400}
                          height={400}
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <VehicleImageFallback className="h-full w-full" />
                      )}
                    </div>
                    <div className="px-2 py-2 md:px-2.5">
                      <p className="truncate text-[10px] font-bold uppercase tracking-wider text-[#C41E1E]">
                        {v.make}
                      </p>
                      <p className="font-heading truncate text-[13px] font-bold leading-tight text-[#111111]">
                        {vehicleCardModelLabel(v)}
                      </p>
                      {yearLabel(v) ? (
                        <p className="mt-0.5 truncate text-[10px] text-[#6B7280]">{yearLabel(v)}</p>
                      ) : null}
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ))
        )}
      </div>
    </div>
  );
}
