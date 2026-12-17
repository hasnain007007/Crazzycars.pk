/**
 * Resolve a blog list/detail cover when featuredImage.url is empty.
 * Prefer stored featuredImage; then first <img> in HTML; then category defaults.
 */

const CATEGORY_COVERS = {
  "floor mats": "/media/products/honda-city-2021-2026-tpe-floor-mats-premium-main-illust-1e8655d9dd.jpg",
  "body kits": "/media/categories/body-kits-extensions-a2edef689e.webp",
  "honda city": "/media/products/honda-city-2021-2026-smooth-black-front-splitter-main-418ceeb9.jpg",
  exterior: "/media/categories/exterior-bd112eab67.webp",
  interior: "/media/categories/interior-61b21f8ec8.webp",
  lighting: "/media/categories/led-lighting-5c8f83f146.webp",
  "led & lighting": "/media/categories/led-lighting-5c8f83f146.webp",
  guides: "/media/categories/universal-accessories-349174b469.webp",
  "buying guides": "/media/categories/universal-accessories-349174b469.webp",
};

/**
 * Blog photos that showed another shop's name, or a stray logo, and our own product photo instead.
 * Matched by the old file, so a new photo chosen in the admin panel is always used as it is.
 */
const OWN_PHOTOS = [
  {
    old: "honda-city-2021-2026-tpe-floor-mats-premium-1-a320428bb9",
    url: "/media/products/honda-city-2021-2026-tpe-floor-mats-premium-main-illust-1e8655d9dd.jpg",
    altText: "Black TPE floor mat set for Honda City",
  },
  {
    old: "honda-city-2021-2025-modulo-style-body-kit-fibreglass-1-66b4479da4",
    url: "/media/products/honda-city-2021-2026-smooth-black-front-splitter-main-418ceeb9.jpg",
    altText: "Honda City with a smooth black front splitter",
  },
  {
    old: "car-door-welcome-logo-lights-1-fa56483fee",
    url: "/media/products/13-universal-honda-710abd108e.jpg",
    altText: "Car door welcome logo light shown on the ground beside a Honda",
  },
];

/** @param {{ url?: string, altText?: string, publicId?: string } | undefined} image */
export function ownBlogPhoto(image) {
  const hit = image?.url && OWN_PHOTOS.find((p) => String(image.url).includes(p.old));
  if (!hit) return image;
  const site = String(image.url).match(/^https?:\/\/[^/]+/)?.[0] || "";
  return { ...image, url: site + hit.url, altText: hit.altText, publicId: "" };
}

const DEFAULT_COVER = "/crazzycars-og-banner.jpg";

function firstContentImage(html) {
  const m = String(html || "").match(/<img[^>]+src=["']([^"']+)["']/i);
  return m?.[1]?.trim() || "";
}

function categoryCover(categories) {
  const list = Array.isArray(categories) ? categories : [];
  for (const raw of list) {
    const key = String(raw || "")
      .trim()
      .toLowerCase();
    if (key && CATEGORY_COVERS[key]) return CATEGORY_COVERS[key];
  }
  return "";
}

/**
 * @param {{ featuredImage?: { url?: string, altText?: string, publicId?: string }, content?: string, categories?: string[], title?: string }} post
 */
export function resolveBlogCover(post) {
  const existing = ownBlogPhoto(post?.featuredImage) || {};
  const url =
    String(existing.url || "").trim() ||
    firstContentImage(post?.content) ||
    categoryCover(post?.categories) ||
    DEFAULT_COVER;

  return {
    url,
    publicId: String(existing.publicId || ""),
    altText: String(existing.altText || post?.title || "CrazzyCars blog").trim(),
  };
}
