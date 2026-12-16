import { categoryBannerUrl, localMediaPath } from "@/lib/cloudinaryImage";
import { CATEGORY_H1_OVERRIDES } from "@/lib/seo/gscAudit2026-10.mjs";
import { resolveCategoryH1 } from "@/lib/categoryHeading";
import { CATEGORY_CARS, realCarCutout } from "@/lib/realCars";
import Link from "next/link";
import LocalMediaImg from "@/components/store/LocalMediaImg";

function productImageUrls(products) {
  const urls = [];
  for (const p of products || []) {
    const u =
      (typeof p.image === "string" ? p.image : p.image?.url) ||
      p.media?.images?.find((i) => i?.isMain)?.url ||
      p.media?.images?.[0]?.url ||
      "";
    if (u && !urls.includes(u)) urls.push(u);
    if (urls.length >= 6) break;
  }
  return urls;
}

/**
 * Category banner. Parts for the outside of the car show a real car; the others show their own photo.
 * Server-safe (no hooks) so the page H1 can SSR outside any useSearchParams island.
 */
export function CategoryHeroBanner({ category, subcategories, products }) {
  const slug = String(category?.slug || "").trim();
  const title = resolveCategoryH1(category, CATEGORY_H1_OVERRIDES[slug]);
  const pick = CATEGORY_CARS[slug];
  const car = pick ? realCarCutout(pick.slug, pick.rear) : null;

  const bannerSlots = (Array.isArray(category?.bannerImages) ? category.bannerImages : []).map((b) => b?.url).filter(Boolean);
  const sideImages = (subcategories || []).map((s) => s?.image?.url).filter(Boolean);
  const rawBanner = category?.image?.url || bannerSlots[0] || sideImages[0] || productImageUrls(products)[0] || "";
  const bannerSrc = !car && rawBanner ? categoryBannerUrl(rawBanner) : "";

  return (
    <div className="cat-hero" data-car={car ? "" : undefined}>
      <div className="cat-hero__copy">
        <h1 className="cat-hero__title">{title}</h1>
        <p className="cat-hero__sub">Delivered across Pakistan. Not sure it fits your car? Ask us on WhatsApp before you order.</p>
      </div>
      {car ? (
        <>
          <div className="cat-hero__car">
            {/* The title beside it already names the page, so the car is decoration. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={car.src} width={car.width} height={car.height} alt="" fetchPriority="high" loading="eager" decoding="async" />
          </div>
          <Link href="/photo-credits" prefetch={false} className="cat-hero__credit">
            Photo credits
          </Link>
        </>
      ) : bannerSrc ? (
        <div className="cat-hero__plate">
          {/* Phones hide this photo (products show sooner), so they get an empty image, not a download. */}
          <picture>
            <source
              media="(max-width: 767px)"
              srcSet="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="
            />
            <LocalMediaImg
              src={bannerSrc}
              master={localMediaPath(rawBanner) || rawBanner}
              alt={category?.image?.altText || category?.name || title || ""}
              title={category?.image?.title || category?.name || ""}
              width={800}
              height={600}
              sizes="(max-width: 768px) 100vw, 40vw"
              fetchPriority="high"
              loading="eager"
              decoding="async"
            />
          </picture>
        </div>
      ) : null}
    </div>
  );
}
