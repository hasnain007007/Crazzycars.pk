import { absoluteUrl } from "@/lib/siteUrl";
import { ROBOTS_INDEX_FOLLOW, ROBOTS_NOINDEX_FOLLOW, ROBOTS_NOINDEX_NOFOLLOW } from "@/lib/seo/robotsMeta";
import { sanitizeMetadata } from "@/lib/safeMetadata";
import { BRAND_NAME } from "@/lib/brand";
import { PK_OG_LOCALE, pakistanAlternates } from "@/lib/seo/pakistanAlternates";

/**
 * Default Open Graph / Twitter image: static premium brand banner in /public.
 * Product / blog / category pages that pass their own `images` keep those.
 */
export const DEFAULT_OG_IMAGE_PATH = "/crazzycars-og-banner.jpg";
export const DEFAULT_OG_IMAGE_WIDTH = 1200;
export const DEFAULT_OG_IMAGE_HEIGHT = 675;
export const DEFAULT_OG_IMAGE_TYPE = "image/jpeg";
/** Static emergency image if a card cannot render (never point the route here in a loop). */
export const FALLBACK_OG_IMAGE_PATH = "/og/default-1200x630.jpg";

export function buildPageMetadata({
  title,
  description,
  path,
  noIndex = false,
  noFollow = false,
  absoluteTitle = false,
  images = null,
}) {
  const url = absoluteUrl(path);
  const ogList =
    Array.isArray(images) && images.length
      ? images.map((img) =>
          typeof img === "string"
            ? { url: img.startsWith("http") ? img : absoluteUrl(img), width: 1200, height: 630, alt: title }
            : {
                url: String(img.url || "").startsWith("http")
                  ? img.url
                  : absoluteUrl(img.url || DEFAULT_OG_IMAGE_PATH),
                width: img.width || 1200,
                height: img.height || 630,
                ...(img.type ? { type: img.type } : {}),
                alt: img.alt || title || BRAND_NAME,
              }
        )
      : [
          {
            url: absoluteUrl(DEFAULT_OG_IMAGE_PATH),
            width: DEFAULT_OG_IMAGE_WIDTH,
            height: DEFAULT_OG_IMAGE_HEIGHT,
            type: DEFAULT_OG_IMAGE_TYPE,
            alt: title || BRAND_NAME,
          },
        ];
  const ogImageUrl = ogList[0]?.url;
  return sanitizeMetadata({
    // The root layout appends "| <storeName>" from the settings document. Titles
    // that already carry the brand opt out, otherwise the name renders twice —
    // and a stale storeName in settings would override the correct brand.
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: pakistanAlternates(url),
    robots: noIndex
      ? noFollow
        ? ROBOTS_NOINDEX_NOFOLLOW
        : ROBOTS_NOINDEX_FOLLOW
      : ROBOTS_INDEX_FOLLOW,
    openGraph: {
      title,
      description,
      url,
      type: "website",
      locale: PK_OG_LOCALE,
      siteName: BRAND_NAME,
      images: ogList,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
    other: {
      "geo.region": "PK-PB",
      "geo.placename": "Gujranwala",
    },
  });
}
