import { resolveDeletedPath } from "./deletedUrlRedirects.mjs";

/**
 * Zero products on this shelf and every descendant.
 * A 200 + “No products found” page is a Google Soft 404, even with noindex.
 */
export function isEmptyCategoryTree(detail) {
  if (!detail) return false;
  return (Number(detail.productCount) || 0) === 0;
}

/**
 * Where an empty shelf sends visitors (and Google): its parent shelf from the
 * breadcrumb, else the categories index. Never the homepage.
 * @param {{ breadcrumbs?: { slug?: string }[], category?: { slug?: string } } | null} detail
 */
export function emptyCategoryRedirectTarget(detail) {
  const crumbs = Array.isArray(detail?.breadcrumbs) ? detail.breadcrumbs : [];
  const self = String(detail?.category?.slug || crumbs[crumbs.length - 1]?.slug || "");
  for (let i = crumbs.length - 2; i >= 0; i--) {
    const slug = String(crumbs[i]?.slug || "").trim();
    if (slug && slug !== self) return finalCategoryPath(`/categories/${slug}`);
  }
  return "/categories";
}

/** Follow merged-category redirects so the empty shelf reaches its target in ONE hop. */
function finalCategoryPath(path) {
  let cur = path;
  for (let i = 0; i < 4; i++) {
    const next = resolveDeletedPath(cur);
    if (!next || next === cur) break;
    cur = next;
  }
  return cur;
}

/** @deprecated use {@link isEmptyCategoryTree} */
export function isEmptyLeafCategory(detail) {
  return isEmptyCategoryTree(detail);
}

/** Drop nav/sitemap nodes whose whole subtree has no active products. */
export function pruneCategoryTreeWithoutProducts(nodes, withProductIds) {
  const keep = (node) => {
    if (!node) return null;
    const children = (Array.isArray(node.children) ? node.children : []).map(keep).filter(Boolean);
    const id = String(node._id || "");
    if ((id && withProductIds.has(id)) || children.length) {
      return { ...node, children };
    }
    return null;
  };
  return (Array.isArray(nodes) ? nodes : []).map(keep).filter(Boolean);
}

/**
 * Drop categories whose /categories/<slug> permanently redirects (merged into another
 * category but still "active" in the DB) — menus must not link to a 308. Any children
 * of a dropped node move up to its parent.
 * @param {(path: string) => boolean} isRedirected
 */
export function pruneRedirectedCategories(nodes, isRedirected) {
  const out = [];
  for (const node of Array.isArray(nodes) ? nodes : []) {
    if (!node) continue;
    const children = pruneRedirectedCategories(node.children, isRedirected);
    if (node.slug && isRedirected(`/categories/${node.slug}`)) {
      out.push(...children);
    } else {
      out.push({ ...node, children });
    }
  }
  return out;
}

export function collectCategorySlugs(nodes, out = new Set()) {
  for (const node of Array.isArray(nodes) ? nodes : []) {
    if (node?.slug) out.add(String(node.slug));
    if (node?.children?.length) collectCategorySlugs(node.children, out);
  }
  return out;
}

function categorySlugFromHref(href) {
  const path = String(href || "").split("?")[0].split("#")[0];
  const m = path.match(/\/categories\/([^/]+)\/?$/);
  return m ? decodeURIComponent(m[1]) : "";
}

/** Drop settings/nav links that point at empty category shelves. */
export function filterLinksToLiveCategories(links, liveSlugs) {
  if (!Array.isArray(links)) return [];
  return links.filter((link) => {
    const slug = categorySlugFromHref(link?.href || link?.url);
    return !slug || liveSlugs.has(slug);
  });
}
