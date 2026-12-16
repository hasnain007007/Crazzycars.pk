import { categoryBannerUrl, localMediaPath } from "@/lib/cloudinaryImage";
import { CATEGORY_H1_OVERRIDES } from "@/lib/seo/gscAudit2026-10.mjs";
import { resolveCategoryH1 } from "@/lib/categoryHeading";
import { CATEGORY_SPOTS } from "@/lib/car3d/parts";
import LocalMediaImg from "@/components/store/LocalMediaImg";
import CategoryCar from "@/components/store/car3d/CategoryCar";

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
 * Category banner: the dark studio from the homepage. Categories for a part of the car show the 3D show car
 * turned to that part; the others stand their own photo on the studio floor.
 * Server-safe (no hooks) so the page H1 can SSR outside any useSearchParams island.
 */
export function CategoryHeroBanner({ category, subcategories, products }) {
  const slug = String(category?.slug || "").trim();
  const title = resolveCategoryH1(category, CATEGORY_H1_OVERRIDES[slug]);
  const spot = CATEGORY_SPOTS[slug] || "";

  const bannerSlots = (Array.isArray(category?.bannerImages) ? category.bannerImages : []).map((b) => b?.url).filter(Boolean);
  const sideImages = (subcategories || []).map((s) => s?.image?.url).filter(Boolean);
  const rawBanner = category?.image?.url || bannerSlots[0] || sideImages[0] || productImageUrls(products)[0] || "";
  const bannerSrc = !spot && rawBanner ? categoryBannerUrl(rawBanner) : "";

  return (
    <div className="cat-hero" data-car={spot || undefined}>
      <div className="cat-hero__copy">
        <h1 className="cat-hero__title">{title}</h1>
        <p className="cat-hero__sub">Delivered across Pakistan. Not sure it fits your car? Ask us on WhatsApp before you order.</p>
      </div>
      {spot ? (
        <>
          <CategoryCar spot={spot} alt={`3D show car for ${category?.name || title}`} />
          <p className="cat-hero__credit">
            3D car: “Car Concept”, Eric Chadwick / DGG,{" "}
            <a href="https://creativecommons.org/licenses/by/4.0/" rel="noopener nofollow license" target="_blank">
              CC BY 4.0
            </a>
            , modified.
          </p>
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
