import { categoryBannerUrl, logoImageUrl, localMediaPath } from "@/lib/cloudinaryImage";
import { trimmedLogoUrl } from "@/lib/storeLogo";
import { CATEGORY_H1_OVERRIDES } from "@/lib/seo/gscAudit2026-10.mjs";
import { resolveCategoryH1 } from "@/lib/categoryHeading";
import { BRAND_NAME } from "@/lib/brand";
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
 * Category hero — flat dark panel, logo chip, large title, banner photo when there is one.
 * Server-safe (no hooks) so the page H1 can SSR outside any useSearchParams island.
 */
export function CategoryHeroBanner({ category, subcategories, products, brand }) {
  const h1Override = CATEGORY_H1_OVERRIDES[String(category?.slug || "").trim()];
  const title = resolveCategoryH1(category, h1Override);
  const imageAlt = category?.image?.altText || category?.name || title || "";
  const imageTitle = category?.image?.title || category?.name || "";
  const storeName = brand?.name || BRAND_NAME;
  const logoUrl = logoImageUrl(trimmedLogoUrl(brand?.logo || "")) || trimmedLogoUrl(brand?.logo || "");

  const bannerSlots = (Array.isArray(category?.bannerImages) ? category.bannerImages : [])
    .map((b) => b?.url)
    .filter(Boolean);
  const sideImages = (subcategories || [])
    .map((s) => s?.image?.url)
    .filter(Boolean);
  const productImgs = productImageUrls(products);

  const rawBanner =
    category?.image?.url ||
    bannerSlots[0] ||
    sideImages[0] ||
    productImgs[0] ||
    "";

  const bannerSrc = rawBanner ? categoryBannerUrl(rawBanner) : "";

  return (
    <div className={`cat-hero cat-hero--brand${bannerSrc ? "" : " cat-hero--plain"}`} aria-label={`${category?.name} — ${storeName}`}>
      <div className="cat-hero__stage">
        <div className="cat-hero__copy">
          <div className="cat-hero__brand">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoUrl}
                alt={storeName || "CrazzyCars.pk"}
                className="cat-hero__brand-logo"
                width={34}
                height={34}
                decoding="async"
                fetchPriority="low"
              />
            ) : (
              <span className="cat-hero__brand-mark" aria-hidden>
                CC
              </span>
            )}
            <div className="cat-hero__brand-text">
              <span className="cat-hero__brand-name">{storeName}</span>
              <span className="cat-hero__brand-tag">Car Accessories · Pakistan</span>
            </div>
          </div>

          <p className="cat-hero__eyebrow">Shop Collection</p>
          <h1 className="cat-hero__title">{title}</h1>
          <p className="cat-hero__sub">
            Built for real roads — fitment-ready parts from {storeName}
          </p>
        </div>

        {bannerSrc ? (
          <div className="cat-hero__visual">
            <div className="cat-hero__visual-frame">
              {/* Phones hide this photo (products show sooner), so they get an empty image, not a download. */}
              <picture>
                <source
                  media="(max-width: 767px)"
                  srcSet="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="
                />
                <LocalMediaImg
                  src={bannerSrc}
                  master={localMediaPath(rawBanner) || rawBanner}
                  alt={imageAlt}
                  title={imageTitle}
                  width={800}
                  height={600}
                  sizes="(max-width: 768px) 100vw, 40vw"
                  fetchPriority="high"
                  loading="eager"
                  decoding="async"
                />
              </picture>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
