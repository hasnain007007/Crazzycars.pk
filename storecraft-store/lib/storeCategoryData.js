/**
 * Shared MongoDB reads for storefront category pages and API routes.
 * Single dbConnect per call site — callers await dbConnect() first or use helpers below.
 */
import { categoryPicture } from "@/lib/categoryPicture";
import { PRODUCT_CHOICE_SELECT } from "@/lib/productChoiceSelect";
import Category from "@/lib/models/Category.model";
import Product from "@/lib/models/Product.model";
import Review from "@/lib/models/Review.model";
import { findPriceSortedPage, priceSortDirection } from "@/lib/priceSort";
import { listingMongoSortSpec } from "@/lib/productListing";
import { pruneCategoryTreeWithoutProducts } from "@/lib/emptyLeafCategory";
import { serializeStoreProductSummary } from "@/lib/storeSerialize";
import { categoryMembershipMongoGuard } from "@/lib/fitment/categoryMembership";
import { shouldDelistFromDiscovery } from "@/lib/seo/carTierPolicy";
import { STYLE_FAMILY_DEFS } from "@/config/carTiers";

export { pruneCategoryTreeWithoutProducts };

/** Canonical storefront status — prefer equality over case-insensitive regex (index-friendly). */
export const ACTIVE_STATUS = "active";
const ACTIVE = ACTIVE_STATUS;

/** Resolve all parent ids for a category (multi-parent `parents` + legacy `parentCategory`). */
export function resolveParentIds(cat) {
  const ids = [];
  const seen = new Set();
  if (Array.isArray(cat.parents) && cat.parents.length) {
    for (const p of cat.parents) {
      const id = String(p?._id || p || "");
      if (id && !seen.has(id)) {
        seen.add(id);
        ids.push(id);
      }
    }
  }
  const legacy = cat.parentCategory?._id
    ? String(cat.parentCategory._id)
    : cat.parentCategory
      ? String(cat.parentCategory)
      : cat.parentId
        ? String(cat.parentId)
        : "";
  if (legacy && !seen.has(legacy)) ids.push(legacy);
  return ids;
}

/**
 * All strict descendant category _ids (active only).
 * Leaf categories: one cheap exists() and return [].
 * Parents: one category scan + in-memory BFS (no recursive DB round-trips).
 */
export async function getActiveDescendantCategoryIds(parentId) {
  const childFilter = {
    status: ACTIVE,
    $or: [{ parentCategory: parentId }, { parents: parentId }],
  };
  const hasChild = await Category.exists(childFilter);
  if (!hasChild) return [];

  const rows = await Category.find({ status: ACTIVE })
    .select("_id parents parentCategory parentId")
    .lean();
  if (!rows.length) return [];
  const childrenMap = buildChildrenIdMap(rows);
  const idSet = strictDescendantIdSet(parentId, childrenMap);
  if (!idSet.size) return [];
  const byId = new Map(rows.map((r) => [String(r._id), r._id]));
  return [...idSet].map((id) => byId.get(id)).filter(Boolean);
}

function productRefsForCounting(p) {
  const refs = new Set();
  for (const c of p.categories || []) {
    if (c != null) refs.add(String(c));
  }
  if (p.category != null) refs.add(String(p.category));
  return refs;
}

/** In-memory: distinct products whose categories intersect `scopeIdStrings` (Set of string ids). */
function countProductsInScope(products, scopeIdStrings) {
  let n = 0;
  for (const p of products) {
    const refs = productRefsForCounting(p);
    let hit = false;
    for (const r of refs) {
      if (scopeIdStrings.has(r)) {
        hit = true;
        break;
      }
    }
    if (hit) n += 1;
  }
  return n;
}

function buildChildrenIdMap(rows) {
  const map = new Map();
  for (const c of rows) {
    const id = String(c._id);
    if (!map.has(id)) map.set(id, []);
  }
  for (const c of rows) {
    for (const pid of resolveParentIds(c)) {
      if (map.has(pid)) map.get(pid).push(String(c._id));
    }
  }
  return map;
}

function strictDescendantIdSet(rootId, childrenMap) {
  const root = String(rootId);
  const stack = [...(childrenMap.get(root) || [])];
  const seen = new Set();
  while (stack.length) {
    const id = stack.pop();
    if (seen.has(id)) continue;
    seen.add(id);
    for (const ch of childrenMap.get(id) || []) stack.push(ch);
  }
  return seen;
}

/**
 * Build AutoJin-style tree. Children with multiple parents appear under each parent.
 */
export function buildCategoryTree(categories) {
  const map = {};
  const roots = [];
  categories.forEach((cat) => {
    map[String(cat._id)] = { ...cat, children: [] };
  });
  categories.forEach((cat) => {
    const parentIds = resolveParentIds(cat);
    if (!parentIds.length) {
      roots.push(map[String(cat._id)]);
      return;
    }
    for (const parentId of parentIds) {
      if (map[parentId]) {
        map[parentId].children.push(map[String(cat._id)]);
      }
    }
  });
  roots.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0) || String(a.name).localeCompare(String(b.name)));
  for (const node of Object.values(map)) {
    if (Array.isArray(node.children) && node.children.length > 1) {
      node.children.sort(
        (a, b) => (a.sortOrder || 0) - (b.sortOrder || 0) || String(a.name).localeCompare(String(b.name))
      );
    }
  }
  return roots;
}

/** Slim tree payload for mega-menu / GET /api/categories/tree */
export function serializeCategoryTreeNode(node) {
  const picture = categoryPicture(node.slug, node.image);
  return {
    // Plain string: an ObjectId can't be passed to client components (StoreHeader mega-menu).
    _id: node._id != null ? String(node._id) : "",
    name: node.name,
    slug: node.slug,
    image: typeof picture === "string" ? picture : picture?.url || "",
    icon: node.icon || node.homepageIcon || "",
    sortOrder: node.sortOrder || 0,
    isFeatured: Boolean(node.isFeatured || node.featured),
    segment: node.segment === "bike" ? "bike" : "car",
    children: Array.isArray(node.children) ? node.children.map(serializeCategoryTreeNode) : [],
  };
}

/**
 * Slim nested tree for mega-menu / header / footer / homepage grid.
 * Skips product counting and parent populates (not needed for navigation UI).
 */
export async function loadStoreCategoriesTreeSlim() {
  const rows = await Category.find({ status: ACTIVE })
    .select(
      "name slug image icon homepageIcon sortOrder isFeatured featured level parents parentCategory parentId segment"
    )
    .sort({ level: 1, sortOrder: 1, name: 1 })
    .lean();

  const categories = rows.map((c) => ({
    ...c,
    isFeatured: Boolean(c.isFeatured || c.featured),
  }));

  return buildCategoryTree(categories);
}

/**
 * Category ids that have at least one active product, plus every ancestor.
 * Used by sitemap + nav so empty shelves are not crawlable Soft 404s.
 */
export async function getCategoryIdsWithProducts() {
  const [directRows, cats] = await Promise.all([
    Product.aggregate([
      { $match: { status: ACTIVE } },
      {
        $project: {
          ids: {
            $setUnion: [
              { $cond: [{ $isArray: "$categories" }, "$categories", []] },
              {
                $cond: [
                  { $and: [{ $ne: ["$category", null] }, { $ne: [{ $type: "$category" }, "missing"] }] },
                  ["$category"],
                  [],
                ],
              },
            ],
          },
        },
      },
      { $unwind: "$ids" },
      { $group: { _id: "$ids" } },
    ]),
    Category.find({ status: ACTIVE }).select("_id parents parentCategory parentId").lean(),
  ]);

  const include = new Set(directRows.map((r) => String(r._id)));
  const byId = new Map(cats.map((c) => [String(c._id), c]));
  let changed = true;
  while (changed) {
    changed = false;
    for (const id of [...include]) {
      const cat = byId.get(id);
      if (!cat) continue;
      for (const pid of resolveParentIds(cat)) {
        if (pid && byId.has(pid) && !include.has(pid)) {
          include.add(pid);
          changed = true;
        }
      }
    }
  }
  return include;
}

/** Active categories with product counts (self + all active subcategories); returns tree when wantTree. */
export async function loadStoreCategoriesTree(wantTree, opts = {}) {
  const featuredOnly = Boolean(opts.featuredOnly);
  const showInFooterOnly = Boolean(opts.showInFooterOnly);
  const showOnHomepageOnly = Boolean(opts.showOnHomepageOnly);
  const includeProductCounts = opts.includeProductCounts !== false;
  const filter = { status: ACTIVE };
  if (featuredOnly) {
    filter.$or = [{ featured: true }, { isFeatured: true }];
  }
  if (showInFooterOnly) {
    filter.showInFooter = true;
  }
  if (showOnHomepageOnly) {
    filter.showOnHomepage = true;
  }

  const rows = await Category.find(filter)
    .select("-seoDraft")
    .populate("parentCategory", "name slug")
    .populate("parents", "name slug")
    .sort({ level: 1, sortOrder: 1, name: 1 })
    .lean();

  const categoryIds = rows.map((c) => c._id);
  const idStrSet = new Set(categoryIds.map(String));
  const childrenMap = buildChildrenIdMap(rows);

  let products = [];
  if (includeProductCounts && categoryIds.length) {
    products = await Product.find({
      status: ACTIVE,
      $or: [{ categories: { $in: categoryIds } }, { category: { $in: categoryIds } }],
    })
      .select("categories category")
      .lean();
  }

  const categories = rows.map((c) => {
    const parentIds = resolveParentIds(c);
    const parentId = parentIds[0] || null;
    const self = String(c._id);
    const scope = new Set([self, ...strictDescendantIdSet(c._id, childrenMap)]);
    const scoped = new Set([...scope].filter((id) => idStrSet.has(id)));
    return {
      ...c,
      parentId,
      parentIds,
      parentName: c.parentCategory?.name || "",
      parentCategory: parentId
        ? { _id: parentId, name: c.parentCategory?.name || "" }
        : null,
      productCount: includeProductCounts ? countProductsInScope(products, scoped) : 0,
      subcategoryCount: (childrenMap.get(self) || []).length,
    };
  });

  return wantTree ? buildCategoryTree(categories) : categories;
}

/** Max products embedded in category SSR payload (first page only). Matches shop default. */
const CATEGORY_PAGE_PRODUCT_LIMIT = 40;

export async function loadStoreCategoryDetail(slugStr, opts = {}) {
  const limit = Math.min(
    48,
    Math.max(1, Number(opts.limit) || CATEGORY_PAGE_PRODUCT_LIMIT)
  );
  const page = Math.max(1, Number(opts.page) || 1);
  const skip = (page - 1) * limit;

  const category = await Category.findOne({
    slug: slugStr,
    status: ACTIVE,
  })
    // Draft text waiting for the owner must never reach the page.
    .select("-seoDraft")
    .populate("parentCategory", "name slug")
    .populate("parents", "name slug")
    .populate("ancestors", "name slug")
    .lean();

  if (!category) return null;

  const catId = category._id;

  const [subcategories, descendantIds, withProducts] = await Promise.all([
    Category.find({
      status: ACTIVE,
      $or: [{ parentCategory: catId }, { parents: catId }],
    })
      .select("name slug image description shortDescription level sortOrder")
      .sort({ sortOrder: 1, name: 1 })
      .lean(),
    getActiveDescendantCategoryIds(catId),
    getCategoryIdsWithProducts(),
  ]);
  const liveSubcategories = (subcategories || [])
    .filter((s) => withProducts.has(String(s._id)))
    .map((s) => ({ ...s, image: categoryPicture(s.slug, s.image) }));

  const allCategoryIds = [catId, ...descendantIds];
  const categoryQuery = {
    status: ACTIVE,
    $or: [{ categories: { $in: allCategoryIds } }, { category: { $in: allCategoryIds } }],
  };
  // opts.extraFilter: e.g. the "Shop by your car" fitment filter (?car=).
  const membershipGuard = categoryMembershipMongoGuard(slugStr);
  const baseQuery = membershipGuard
    ? { $and: [categoryQuery, membershipGuard] }
    : categoryQuery;
  const productQuery = opts.extraFilter ? { $and: [baseQuery, opts.extraFilter] } : baseQuery;

  const sortSpec = listingMongoSortSpec(opts.sort);

  const byPrice = Boolean(priceSortDirection(sortSpec));
  const cardFields = `name slug media.images pricing.regularPrice pricing.salePrice inventory featured newArrival status createdAt updatedAt shortDescription articleNo brand gtin ean mpn partNumber categories rating averageRating ratingAverage reviewCount totalReviews numReviews primaryCarSlug ${PRODUCT_CHOICE_SELECT}`;

  const [found, productCount] = await Promise.all([
    byPrice
      ? // Hide the delisted clones before paging, or the next page starts too early.
        findPriceSortedPage(Product, productQuery, {
          sortSpec,
          skip,
          limit,
          select: cardFields,
          populate: "categories",
          keep: (p) => !shouldDelistFromDiscovery(p),
          keepFields: "media.images primaryCarSlug",
        })
      : Product.find(productQuery)
          .select(cardFields)
          .populate("categories", "name slug")
          .sort(sortSpec)
          .skip(skip)
          .limit(Math.min(limit * 3, 96))
          .lean()
          .then((rows) => ({ rows, total: null })),
    Product.countDocuments(productQuery),
  ]);

  // Drop tier-2/3 R3 per-car clones from public category grids (car-tier SEO).
  let products = (found.rows || []).filter((p) => !shouldDelistFromDiscovery(p));

  // Splitters category page 1: pin Batman mains + featured, then the rest.
  // Not when the shopper sorts by price: then price order wins.
  if (
    !byPrice &&
    String(slugStr || "").toLowerCase() === "splitters-side-skirts" &&
    Number(opts.page || 1) <= 1 &&
    !opts.extraFilter
  ) {
    const mainSlugs = Object.values(STYLE_FAMILY_DEFS.batman.parentsByStyleKey);
    const mains = await Product.find({
      status: ACTIVE,
      slug: { $in: mainSlugs },
      securityHold: { $ne: true },
    })
      .select(
        `name slug media.images pricing.regularPrice pricing.salePrice inventory featured newArrival status createdAt updatedAt shortDescription articleNo brand gtin ean mpn partNumber categories rating averageRating ratingAverage reviewCount totalReviews numReviews primaryCarSlug ${PRODUCT_CHOICE_SELECT}`
      )
      .populate("categories", "name slug")
      .lean();
    const seen = new Set();
    const pinned = [];
    for (const p of [...(mains || []), ...products.filter((p) => p.featured)]) {
      const s = String(p.slug || "");
      if (!s || seen.has(s) || shouldDelistFromDiscovery(p)) continue;
      seen.add(s);
      pinned.push(p);
    }
    for (const p of products) {
      const s = String(p.slug || "");
      if (!s || seen.has(s)) continue;
      seen.add(s);
      pinned.push(p);
    }
    products = pinned;
  }

  products = products.slice(0, limit);

  const productIds = (products || []).map((p) => p._id).filter(Boolean);
  // Attached for JSON-LD ItemList only (customer-sourced). Cards still use Product.reviewCount.
  const reviewDocs = productIds.length
    ? await Review.find({
        product: { $in: productIds },
        status: "approved",
        source: "customer",
      })
        .select("product reviewer.name rating title body createdAt featured source status")
        .sort({ featured: -1, createdAt: -1 })
        .lean()
    : [];
  const reviewsByProduct = new Map();
  for (const r of reviewDocs) {
    const key = String(r.product);
    const list = reviewsByProduct.get(key) || [];
    if (list.length >= 2) continue;
    list.push(r);
    reviewsByProduct.set(key, list);
  }

  const breadcrumbs = [];
  const anc = category.ancestors;
  if (Array.isArray(anc) && anc.length > 0 && anc[0] && typeof anc[0] === "object" && anc[0].name) {
    for (const a of anc) {
      breadcrumbs.push({ _id: a._id, name: a.name, slug: a.slug });
    }
  } else if (category.parentCategory && typeof category.parentCategory === "object" && category.parentCategory.name) {
    breadcrumbs.push({
      _id: category.parentCategory._id,
      name: category.parentCategory.name,
      slug: category.parentCategory.slug,
    });
  }
  breadcrumbs.push({ _id: category._id, name: category.name, slug: category.slug });

  return {
    category,
    subcategories: liveSubcategories,
    // Serialize so JSON-LD always gets top-level price + rating fields (not bare Mongo docs).
    products: (products || []).map((p) => ({
      ...serializeStoreProductSummary(p, { leanCard: true, maxImages: 2 }),
      createdAt: p.createdAt || null,
      updatedAt: p.updatedAt || null,
      reviews: reviewsByProduct.get(String(p._id)) || [],
    })),
    breadcrumbs,
    /** Alias for clients expecting `breadcrumb` */
    breadcrumb: breadcrumbs,
    productCount,
    totalIncludingSubcategories: productCount,
    page,
    limit,
    totalPages: Math.ceil((found.total ?? productCount) / limit) || 1,
  };
}
