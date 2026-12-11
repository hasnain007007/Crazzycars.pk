/**
 * Neighbor loaders for storefront detail pages (list-order aware).
 */
import Product from "@/lib/models/Product.model";
import BlogPost from "@/lib/models/BlogPost.model";
import Category from "@/lib/models/Category.model";
import Page from "@/lib/models/Page.model";
import Vehicle from "@/lib/models/Vehicle.model";
import { WEBSITE_PRODUCT_FILTER } from "@/lib/productVisibility";
import { productPath } from "@/lib/productPath";
import { categoryHref } from "@/lib/categories";
import { CITY_LANDING_SLUGS, cityPath, mergeCityLanding } from "@/lib/cityLandingPages";
import { findNeighborsByOrder, neighborsFromList } from "@/lib/findNeighbors";
import { DELETED_URL_REDIRECTS, isRedirectSourcePath } from "@/lib/deletedUrlRedirects.mjs";
import { VEHICLE_SLUGS_MUST_404, resolveVehicleSlugRedirect } from "@/lib/vehicleSlugRedirects.mjs";
import { loadProductsForVehicle } from "@/lib/vehiclePageData";

/** Category slugs whose /categories/<slug> permanently redirects (merged categories). */
const REDIRECTED_CATEGORY_SLUGS = DELETED_URL_REDIRECTS.filter((r) =>
  r.source.startsWith("/categories/")
).map((r) => r.source.slice("/categories/".length).toLowerCase());

export async function loadProductNeighbors(product) {
  if (!product?._id) return { prev: null, next: null };
  return findNeighborsByOrder(Product, product, {
    where: { ...WEBSITE_PRODUCT_FILTER },
    orderBy: { createdAt: -1 },
    labelField: "name",
    hrefForDoc: (doc) => productPath(doc.slug),
    extraSelect: "slug",
  });
}

export async function loadBlogNeighbors(post) {
  if (!post?._id) return { prev: null, next: null };
  return findNeighborsByOrder(BlogPost, post, {
    where: { status: "published" },
    orderBy: { publishedAt: -1, createdAt: -1 },
    labelField: "title",
    hrefForDoc: (doc) => `/blogs/${doc.slug}`,
    extraSelect: "slug",
  });
}

export async function loadCategoryNeighbors(category) {
  if (!category?._id) return { prev: null, next: null };
  // A merged category still "active" in the DB 308s away — linking to it is a wasted hop.
  return findNeighborsByOrder(Category, category, {
    where: { status: "active", slug: { $nin: REDIRECTED_CATEGORY_SLUGS } },
    orderBy: { level: 1, sortOrder: 1, name: 1 },
    labelField: "name",
    hrefForDoc: (doc) => categoryHref(doc.slug),
    extraSelect: "slug",
  });
}

function vehicleHubLinkable(slug) {
  const path = `/cars/${slug}`;
  return (
    Boolean(slug) &&
    !VEHICLE_SLUGS_MUST_404.includes(path) &&
    !resolveVehicleSlugRedirect(path) &&
    !isRedirectSourcePath(path)
  );
}

/**
 * Prev/next car hubs. Skips hubs that 404 (no products after title-model filtering —
 * same rule as sitemap-cars) or redirect, so the nav never links to a dead page.
 */
export async function loadVehicleNeighbors(vehicle) {
  if (!vehicle?._id) return { prev: null, next: null };
  const all = await Vehicle.find({ isActive: true })
    .sort({ make: 1, model: 1, yearFrom: 1, _id: 1 })
    .lean(); // full doc: loadProductsForVehicle needs the vehicle's fitment fields
  const idx = all.findIndex((v) => String(v._id) === String(vehicle._id));
  if (idx < 0) return { prev: null, next: null };

  const live = new Map();
  const isLive = async (v) => {
    const key = String(v._id);
    if (!live.has(key)) {
      let ok = vehicleHubLinkable(String(v.slug || "").trim());
      if (ok) {
        try {
          ok = (await loadProductsForVehicle(v, { limit: 500 })).length > 0; // same as hub page
        } catch {
          ok = false;
        }
      }
      live.set(key, ok);
    }
    return live.get(key);
  };
  const walk = async (step) => {
    for (let i = idx + step; i >= 0 && i < all.length; i += step) {
      if (await isLive(all[i])) return all[i];
    }
    return null;
  };
  const toLink = (v) =>
    v ? { id: String(v._id), name: String(v.displayName || v.model || "Car").trim(), href: `/cars/${v.slug}` } : null;
  const [prev, next] = await Promise.all([walk(-1), walk(1)]);
  return { prev: toLink(prev), next: toLink(next) };
}

export async function loadCmsPageNeighbors(page, { hrefPrefix = "" } = {}) {
  if (!page?._id) return { prev: null, next: null };
  const prefix = String(hrefPrefix || "").replace(/\/$/, "");
  return findNeighborsByOrder(Page, page, {
    where: { status: "published" },
    orderBy: { updatedAt: -1 },
    labelField: "title",
    hrefForDoc: (doc) => (prefix ? `${prefix}/${doc.slug}` : `/${doc.slug}`),
    extraSelect: "slug",
  });
}

export function loadCityNeighbors(citySlug) {
  const items = CITY_LANDING_SLUGS.map((slug) => {
    const city = mergeCityLanding(slug);
    return {
      slug,
      name: city?.name || slug,
      href: cityPath(slug),
    };
  });
  return neighborsFromList(items, (item) => item.slug === String(citySlug || "").toLowerCase());
}
