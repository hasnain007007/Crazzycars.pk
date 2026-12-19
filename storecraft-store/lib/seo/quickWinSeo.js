/**
 * Titles and descriptions for pages that already rank for a query but get few clicks
 * (Search Console, Sep–Dec 2026). Each leads with the real lowest live price, looked up
 * from the database (cached 1 hour), so "from Rs X" stays true when prices change.
 * Title ≤ 60 and description ≤ 155 characters; a shorter fallback is used if needed.
 */
import { unstable_cache } from "next/cache";

const pkr = (n) => `Rs ${Math.round(Number(n) || 0).toLocaleString("en-PK")}`;

/** @type {Record<string, { query: string, source: object, title: (p: string) => string[], description: (p: string) => string[] }>} */
export const QUICK_WIN_SEO = {
  "/cars/honda-civic-x-2016-2021": {
    query: "civic x interior · honda civic x interior",
    source: { slugPattern: "civic-x|civic-10th|civic-type-r-style", categorySlugs: ["interior"] },
    title: (p) => [`Honda Civic X Interior Accessories from ${p}`, `Civic X Interior Accessories from ${p}`],
    description: (p) => [
      `Civic X interior accessories in Pakistan from ${p}: carbon-look trims, door panels and switch covers, plus spoilers and body kits. COD on eligible items.`,
      `Civic X interior accessories from ${p}: carbon-look trims, door panels and switch covers. COD on eligible items.`,
    ],
  },
  "/categories/splitters-side-skirts": {
    query: "side skirts",
    source: { categorySlugs: ["splitters-side-skirts"], nameMustMatch: "side skirt|splitter" },
    title: (p) => [`Side Skirts & Splitters from ${p} | CrazzyCars.pk`, `Side Skirts & Splitters from ${p}`],
    description: (p) => [
      `Side skirts, front splitters and rear bumper splitters for Civic, Corolla, City and more from ${p}. Prices in Pakistan, COD on eligible items.`,
    ],
  },
  "/honda-city-2008-2014-complete-body-kit": {
    query: "honda city body kit price in pakistan",
    source: { productSlugs: ["honda-city-2008-2014-complete-body-kit"] },
    title: (p) => [`Honda City Body Kit Price in Pakistan: ${p} (2008-2014)`, `Honda City Body Kit Price in Pakistan: ${p}`],
    description: (p) => [
      `Honda City 2008-2014 complete body kit price in Pakistan: ${p}. Front, rear and side skirts. Prepaid order, delivery across Pakistan.`,
    ],
  },
  "/categories/quarter-window-louvers": {
    query: "quarter glass",
    // Name check: the category also holds a few unrelated items (e.g. a steering trim).
    source: { categorySlugs: ["quarter-window-louvers"], nameMustMatch: "louver|quarter" },
    title: (p) => [`Quarter Glass Louvers from ${p} | CrazzyCars.pk`, `Quarter Glass Louvers from ${p}`],
    description: (p) => [
      `Quarter glass and quarter window louvers from ${p} for Civic, Corolla, City, Alto, Yaris and Prius in Pakistan. COD on eligible items.`,
    ],
  },
  "/categories/led-indicator-lights": {
    query: "led indicator",
    source: { categorySlugs: ["led-indicator-lights"], nameMustMatch: "indicator" },
    title: (p) => [`LED Indicator Lights for Cars from ${p} | CrazzyCars.pk`, `LED Indicator Lights for Cars from ${p}`],
    description: (p) => [
      `LED indicator lights and bulbs for cars from ${p}, including side mirror indicators for Corolla, Civic and City. COD on eligible items.`,
    ],
  },
  "/toyota-corolla-x-2017-2020-front-bumper-replacement": {
    query: "corolla x bumper price in pakistan",
    source: { productSlugs: ["toyota-corolla-x-2017-2020-front-bumper-replacement"] },
    title: (p) => [`Corolla X Bumper Price in Pakistan: ${p} (2017-2020)`, `Corolla X Bumper Price in Pakistan: ${p}`],
    description: (p) => [
      `Toyota Corolla X 2017-2020 front bumper replacement price in Pakistan: ${p}. Delivery across Pakistan from Gujranwala.`,
    ],
  },
  "/toyota-corolla-grande-steering-wheel-trim-in-carbon-fiber-multimedia": {
    query: "grande steering wheel",
    source: { productSlugs: ["toyota-corolla-grande-steering-wheel-trim-in-carbon-fiber-multimedia"] },
    title: (p) => [`Corolla Grande Steering Wheel Carbon-Look Trim: ${p}`, `Grande Steering Wheel Trim: ${p}`],
    description: (p) => [
      `Toyota Corolla Grande steering wheel carbon-look trim with multimedia buttons, price in Pakistan ${p}. COD on eligible items.`,
    ],
  },
  "/toyota-corolla-grande-2014-2018-carbon-fiber-steering-wheel-paddle-shifters-pair": {
    query: "grande paddle shifter",
    source: { productSlugs: ["toyota-corolla-grande-2014-2018-carbon-fiber-steering-wheel-paddle-shifters-pair"] },
    title: (p) => [`Corolla Grande Paddle Shifters Price: ${p} (Carbon-Look)`, `Grande Paddle Shifters Price: ${p}`],
    description: (p) => [
      `Toyota Corolla Grande 2014-2018 carbon-look steering wheel paddle shifters (pair), price in Pakistan ${p}. COD on eligible items.`,
    ],
  },
  "/categories/interior-lights": {
    query: "ambient light for car price in pakistan · car interior lights",
    source: { categorySlugs: ["interior-lights"] },
    title: (p) => [`Car Interior & Ambient Lights Price in Pakistan: ${p}+`, `Car Interior & Ambient Lights from ${p}`],
    description: (p) => [
      `Car interior lights and ambient lights in Pakistan from ${p}: LED strips, roof and footwell lights. Price on every listing, COD on eligible items.`,
      `Car interior and ambient lights in Pakistan from ${p}. Price on every listing, COD on eligible items.`,
    ],
  },
};

export function pickFitting(options, max) {
  return (options || []).find((t) => t.length <= max) || null;
}

function effectivePrice(p) {
  const pr = p?.pricing || {};
  const sale = Number(pr.salePrice) || 0;
  const reg = Number(pr.regularPrice) || 0;
  return sale > 0 && (!reg || sale < reg) ? sale : reg;
}

async function lowestLivePrice(source) {
  const [{ dbConnect }, { default: Product }, { default: Category }, { WEBSITE_PRODUCT_FILTER }] = await Promise.all([
    import("@/lib/db"),
    import("@/lib/models/Product.model"),
    import("@/lib/models/Category.model"),
    import("@/lib/productVisibility"),
  ]);
  await dbConnect();
  const q = { ...WEBSITE_PRODUCT_FILTER };
  if (source.productSlugs) q.slug = { $in: source.productSlugs };
  if (source.slugPattern) q.slug = { $regex: source.slugPattern, $options: "i" };
  if (source.categorySlugs) {
    const roots = await Category.find({ slug: { $in: source.categorySlugs }, status: "active" }).select("_id").lean();
    const rootIds = roots.map((c) => c._id);
    if (!rootIds.length) return null;
    const kids = await Category.find({ status: "active", $or: [{ parents: { $in: rootIds } }, { ancestors: { $in: rootIds } }, { parentCategory: { $in: rootIds } }] })
      .select("_id")
      .lean();
    const ids = [...rootIds, ...kids.map((c) => c._id)];
    q.$or = [{ categories: { $in: ids } }, { category: { $in: ids } }];
  }
  const rows = await Product.find(q).select("name pricing").lean();
  const nameRx = source.nameMustMatch ? new RegExp(source.nameMustMatch, "i") : null;
  const prices = rows
    .filter((r) => !nameRx || nameRx.test(String(r.name || "")))
    .map(effectivePrice)
    .filter((n) => n > 0);
  return prices.length ? Math.min(...prices) : null;
}

const cachedLowest = unstable_cache(async (path) => {
  const cfg = QUICK_WIN_SEO[path];
  if (!cfg) return null;
  try {
    return await lowestLivePrice(cfg.source);
  } catch {
    return null;
  }
}, ["quick-win-lowest-price-v2"], { revalidate: 3600 });

/** { title, description } for a quick-win page, or null (unknown page / no live price). */
export async function quickWinMeta(path) {
  const cfg = QUICK_WIN_SEO[path];
  if (!cfg) return null;
  const min = await cachedLowest(path);
  if (!min) return null;
  const p = pkr(min);
  const title = pickFitting(cfg.title(p), 60);
  const description = pickFitting(cfg.description(p), 155);
  if (!title || !description) return null;
  return { title, description };
}

/** Apply quick-win title/description onto built metadata. */
export function applyQuickWin(meta, qw) {
  if (!qw || !meta) return meta;
  return {
    ...meta,
    title: { absolute: qw.title },
    description: qw.description,
    openGraph: meta.openGraph ? { ...meta.openGraph, title: qw.title, description: qw.description } : meta.openGraph,
    twitter: meta.twitter ? { ...meta.twitter, title: qw.title, description: qw.description } : meta.twitter,
  };
}

/** Wrap a generateMetadata so quick-win pages get their title/description. */
export function withQuickWinMetadata(fn, pathOf) {
  return async function quickWinMetadata(ctx) {
    const meta = await fn(ctx);
    try {
      const path = await pathOf(ctx);
      return applyQuickWin(meta, await quickWinMeta(path));
    } catch {
      return meta;
    }
  };
}
