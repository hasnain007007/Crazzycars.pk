import Link from "next/link";
import { STORE_POLICY } from "@/config/store-policy";
import { notFound } from "next/navigation";
import { dbConnect } from "@/lib/db";
import Category from "@/lib/models/Category.model";
import Product from "@/lib/models/Product.model";
import Settings from "@/lib/models/Settings.model";
import {
  CITY_LANDING_SLUGS,
  cityPath,
  mergeCityLanding,
} from "@/lib/cityLandingPages";
import { breadcrumbJsonLd, webPageJsonLd } from "@/lib/seo/jsonld";
import { faqPageJsonLd } from "@/lib/seo/keywordStrategyFaqs";
import { FaqSection } from "@/components/store/FaqSection";
import { DetailNeighborNav } from "@/components/store/DetailNeighborNav";
import { sanitizeCategoryHtml } from "@/lib/sanitizeHtml";
import { safeJsonLd } from "@/lib/safeJsonLd";
import { withSafeMetadata } from "@/lib/safeMetadata";
import { WEBSITE_PRODUCT_FILTER } from "@/lib/productVisibility";
import { effectiveUnitPrice } from "@/lib/storePricing";
import { BRAND_NAME, withBrandTitleSuffix } from "@/lib/brand";
import { loadCityNeighbors } from "@/lib/storeNeighborLoaders";
import { cardImageUrl } from "@/lib/cloudinaryImage";
import { cityIsIndexable, getCityStats, roundedDownLabel, CITY_MIN_DELIVERED_90D } from "@/lib/cityStats";
import { cityRuleFaqs } from "@/lib/cityRuleFaqs";

export const revalidate = 3600;

const SITE = "https://crazzycars.pk";

function formatPkr(n) {
  const v = Math.round(Number(n) || 0);
  return `Rs. ${v.toLocaleString("en-PK")}`;
}

async function loadCityPage(citySlug) {
  const key = String(citySlug || "").trim().toLowerCase();
  if (!CITY_LANDING_SLUGS.includes(key)) return null;
  await dbConnect();
  const settings = await Settings.findOne({ singletonKey: "default" })
    .select("cityPages general contactPage")
    .lean();
  const override = settings?.cityPages?.[key] || {};
  const city = mergeCityLanding(key, override);
  if (!city) return null;

  const catSlugs = city.topCategorySlugs || [];
  const categories = catSlugs.length
    ? await Category.find({ slug: { $in: catSlugs }, status: "active" })
        .select("name slug shortDescription")
        .lean()
    : [];
  const catBySlug = new Map(categories.map((c) => [c.slug, c]));
  const orderedCats = catSlugs.map((s) => catBySlug.get(s)).filter(Boolean);

  const catIds = orderedCats.map((c) => c._id);
  let products = [];
  if (catIds.length) {
    const rows = await Product.find({
      ...WEBSITE_PRODUCT_FILTER,
      categories: { $in: catIds },
    })
      .select("name slug media pricing categories")
      .sort({ featured: -1, createdAt: -1 })
      .limit(12)
      .lean();
    products = rows.map((p) => {
      const img = (p.media?.images || []).find((i) => i.isMain) || p.media?.images?.[0];
      const raw = img?.url || "";
      return {
        name: p.name,
        slug: p.slug,
        href: `/${p.slug}`,
        // Card slot: -400.webp (masters stay on disk for onError / OG).
        image: raw ? cardImageUrl(raw, 400) || raw : "",
        price: effectiveUnitPrice(p) || Number(p.pricing?.regularPrice) || 0,
      };
    });
  }

  return { city, categories: orderedCats, products, settings };
}

export function generateStaticParams() {
  return CITY_LANDING_SLUGS.map((city) => ({ city }));
}

export const generateMetadata = withSafeMetadata(async function cityMeta({ params }) {
  const { city: cityParam } = await params;
  const data = await loadCityPage(cityParam);
  if (!data) return { title: "Not Found", robots: { index: false, follow: false } };
  const { city } = data;
  const canonical = `${SITE}${cityPath(city.slug)}`;
  const stats = await getCityStats(city.name);
  const indexable = cityIsIndexable(stats, city.name);
  return {
    ...(indexable ? {} : { robots: { index: false, follow: true } }),
    title: { absolute: withBrandTitleSuffix(city.metaTitle) },
    description: city.metaDescription,
    alternates: { canonical },
    openGraph: {
      title: city.metaTitle,
      description: city.metaDescription,
      url: canonical,
      images: [
        {
          url: "/crazzycars-og-banner.jpg",
          width: 1200,
          height: 675,
          type: "image/jpeg",
        },
      ],
    },
  };
});

export default async function CityAccessoriesPage({ params }) {
  const { city: cityParam } = await params;
  const data = await loadCityPage(cityParam);
  if (!data) notFound();
  const { city, categories, products, settings } = data;

  const crumbs = [
    { name: "Home", url: "/" },
    { name: `Car accessories ${city.name}`, url: cityPath(city.slug) },
  ];
  const breadcrumbLd = breadcrumbJsonLd(crumbs);
  const stats = await getCityStats(city.name);
  const ruleFaqs = cityRuleFaqs(city);
  const seenQ = new Set(ruleFaqs.map((f) => f.question.toLowerCase()));
  const cityFaqs = [...ruleFaqs, ...(city.faq || []).filter((f) => !seenQ.has(String(f.question || "").toLowerCase()))];
  const faqLd = faqPageJsonLd(cityFaqs);
  const introHtml = sanitizeCategoryHtml(city.introHtml);

  // The shop is one business in Gujranwala: its single AutoPartsStore node lives in the
  // root layout. City pages describe themselves as a WebPage about that store (no second
  // LocalBusiness with another @id, no fake branch per city) — SEO plan 2.2 / 2.5.
  const cityPageLd = webPageJsonLd({
    path: cityPath(city.slug),
    name: city.h1 || `Car accessories ${city.name}`,
    description: city.metaDescription,
  });

  return (
    <div style={{ background: "#fff", minHeight: "100vh" }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbLd) }}
      />
      {faqLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(faqLd) }}
        />
      ) : null}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(cityPageLd) }}
      />

      <section
        style={{
          background: "linear-gradient(135deg, #141414 0%, #1f1f1f 55%, #2a1515 100%)",
          color: "#fff",
          padding: "36px 16px 40px",
        }}
      >
        <div className="store-container" style={{ maxWidth: 920 }}>
          <p
            style={{
              margin: 0,
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "#F87171",
            }}
          >
            {city.name} · {city.province}
          </p>
          <h1
            className="text-white"
            style={{
              margin: "10px 0 0",
              fontFamily: "var(--font-heading), Rajdhani, sans-serif",
              fontSize: "clamp(22px, 3.4vw, 34px)",
              fontWeight: 700,
              lineHeight: 1.25,
            }}
          >
            {city.h1}
          </h1>
          <p style={{ margin: "14px 0 0", fontSize: 15, color: "#E5E7EB" }}>
            <strong>Delivery:</strong> {city.deliveryDays}
          </p>
          <p style={{ margin: "6px 0 0", fontSize: 14, color: "#D1D5DB" }}>{city.deliveryNote}</p>
        </div>
      </section>

      <div
        className="store-container prose prose-neutral max-w-none"
        style={{ padding: "28px 16px 8px", maxWidth: 920 }}
        dangerouslySetInnerHTML={{ __html: introHtml }}
      />

      {stats ? (
        <section className="store-container" aria-label={`CrazzyCars.pk orders in ${city.name}`} style={{ padding: "12px 16px 4px", maxWidth: 920 }}>
          <h2 style={{ margin: "0 0 10px", fontSize: 20, fontWeight: 700 }}>Ordering to {city.name}: the facts</h2>
          <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.8, fontSize: 15, color: "#374151" }}>
            {stats.deliveredCount90 >= CITY_MIN_DELIVERED_90D ? (
              <li>
                <strong>{roundedDownLabel(stats.deliveredCount90)} orders</strong> delivered to {city.name} in the last 90 days.
              </li>
            ) : null}
            <li>
              Delivery charge: Rs {STORE_POLICY.shipping.standardFeePKR.toLocaleString("en-PK")} per order, Rs {STORE_POLICY.shipping.bulkyFeePKR.toLocaleString("en-PK")} with bulky items. Body kits: you pay the courier's freight on collection.
            </li>
            {city.deliveryDays ? <li>Delivery time: {city.deliveryDays}</li> : null}
            {stats.topCourier ? <li>Most {city.name} orders go by {stats.topCourier}.</li> : null}
          </ul>
          {stats.topProducts.length ? (
            <>
              <h3 style={{ margin: "16px 0 6px", fontSize: 16, fontWeight: 700 }}>Most ordered from {city.name} (last 90 days)</h3>
              <ol style={{ margin: 0, paddingLeft: 20, lineHeight: 1.8, fontSize: 15 }}>
                {stats.topProducts.map((p) => (
                  <li key={p.slug}>
                    <Link href={`/${p.slug}`}>{p.name}</Link>
                  </li>
                ))}
              </ol>
            </>
          ) : null}
          {stats.reviews.length ? (
            <>
              <h3 style={{ margin: "16px 0 6px", fontSize: 16, fontWeight: 700 }}>What {city.name} customers say</h3>
              {stats.reviews.map((r, i) => (
                <blockquote key={i} style={{ margin: "0 0 10px", padding: "8px 12px", borderLeft: "3px solid #E5E7EB", fontSize: 14, color: "#374151" }}>
                  <span aria-label={`${r.rating} out of 5 stars`}>{"★".repeat(r.rating)}</span> {r.body}
                  <footer style={{ fontSize: 12, color: "#6B7280", marginTop: 4 }}>
                    {r.name}, {city.name}
                    {r.productSlug ? (
                      <>
                        {" · "}
                        <Link href={`/${r.productSlug}`}>{r.productName || "product"}</Link>
                      </>
                    ) : null}
                  </footer>
                </blockquote>
              ))}
            </>
          ) : null}
          <p style={{ margin: "10px 0 0", fontSize: 12, color: "#6B7280" }}>Figures update daily from our order records.</p>
        </section>
      ) : null}

      {categories.length ? (
        <section className="store-container" style={{ padding: "20px 16px" }}>
          <h2 style={{ margin: "0 0 14px", fontSize: 20, fontWeight: 700 }}>Top categories in {city.name}</h2>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
              gap: 12,
            }}
          >
            {categories.map((c) => (
              <Link
                key={c.slug}
                href={`/categories/${c.slug}`}
                style={{
                  display: "block",
                  padding: "14px 16px",
                  borderRadius: 10,
                  border: "1px solid #E5E5E5",
                  textDecoration: "none",
                  color: "#111",
                  fontWeight: 650,
                }}
              >
                {c.name}
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {products.length ? (
        <section className="store-container" style={{ padding: "12px 16px 28px" }}>
          <h2 style={{ margin: "0 0 14px", fontSize: 20, fontWeight: 700 }}>Popular right now</h2>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))",
              gap: 14,
            }}
          >
            {products.map((p) => (
              <Link
                key={p.slug}
                href={p.href}
                style={{ textDecoration: "none", color: "#111" }}
              >
                <div
                  style={{
                    border: "1px solid #E5E5E5",
                    borderRadius: 10,
                    overflow: "hidden",
                    background: "#fff",
                  }}
                >
                  {p.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.image}
                      alt={p.name}
                      width={320}
                      height={320}
                      style={{ width: "100%", aspectRatio: "1", objectFit: "cover" }}
                      loading="lazy"
                    />
                  ) : (
                    <div style={{ aspectRatio: "1", background: "#f3f4f6" }} />
                  )}
                  <div style={{ padding: "10px 12px 12px" }}>
                    <p style={{ margin: 0, fontSize: 13, fontWeight: 600, lineHeight: 1.35 }}>{p.name}</p>
                    <p style={{ margin: "6px 0 0", fontSize: 13, color: "#C41E1E", fontWeight: 700 }}>
                      {formatPkr(p.price)}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <FaqSection title={`FAQs — car accessories in ${city.name}`} items={cityFaqs} />

      <DetailNeighborNav {...loadCityNeighbors(city.slug)} />

      <p className="store-container" style={{ padding: "0 16px 40px", fontSize: 14, color: "#555" }}>
        Also shopping from another city? See{" "}
        {CITY_LANDING_SLUGS.filter((s) => s !== city.slug).map((s, i) => (
          <span key={s}>
            {i > 0 ? " · " : null}
            <Link href={cityPath(s)} style={{ color: "#C41E1E", fontWeight: 600 }}>
              {mergeCityLanding(s)?.name || s}
            </Link>
          </span>
        ))}
        .
      </p>
    </div>
  );
}
