/**
 * Real numbers for the city pages, from orders and approved reviews. Recalculated
 * once a day. No names, phones or addresses leave this file — only counts, product
 * links and the review text customers agreed to publish.
 *
 * Index rule (owner, 19 Dec 2026): a city page is indexable only with 10+ delivered
 * orders in the last 90 days; otherwise "noindex, follow" and out of the sitemap
 * (still linked from the footer). Exception: cities in CITY_ALWAYS_INDEX.
 */
import { unstable_cache } from "next/cache";

export const CITY_MIN_DELIVERED_90D = 10;
/** Open to Google whatever the order count: the shop is in Gujranwala (owner, 19 Dec 2026). */
export const CITY_ALWAYS_INDEX = Object.freeze(["gujranwala"]);
const DAY = 86_400_000;

/** "47" → "40+" (rounded down to the ten). */
export function roundedDownLabel(n) {
  const v = Math.floor(Number(n) || 0);
  if (v < 10) return String(v);
  return `${Math.floor(v / 10) * 10}+`;
}

/** "Run Courier (Leopard2)" → "Run Courier"; "Postex" → "PostEx". */
export function cleanCourierName(raw) {
  const s = String(raw || "").replace(/\(.*?\)/g, "").trim();
  if (!s || /^other$/i.test(s)) return "";
  if (/^postex$/i.test(s)) return "PostEx";
  if (/^run\s*courier$|^runcourier$/i.test(s)) return "Run Courier";
  if (/^leopards?$/i.test(s)) return "Leopards";
  return s;
}

const escapeRx = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

async function computeCityStats(cityName) {
  const [{ dbConnect }, { default: Order }, { default: Product }, { default: Review }, { WEBSITE_PRODUCT_FILTER }, { shouldDelistFromDiscovery }] =
    await Promise.all([
      import("@/lib/db"),
      import("@/lib/models/Order.model"),
      import("@/lib/models/Product.model"),
      import("@/lib/models/Review.model"),
      import("@/lib/productVisibility"),
      import("@/lib/seo/carTierPolicy"),
    ]);
  await dbConnect();
  const since = new Date(Date.now() - 90 * DAY);
  const cityRx = new RegExp(`^\\s*${escapeRx(cityName)}\\b`, "i");
  const base = { isDemo: { $ne: true }, "shippingAddress.city": cityRx };

  const delivered = await Order.find({
    ...base,
    orderStatus: "delivered",
    $or: [{ deliveredAt: { $gte: since } }, { deliveredAt: null, updatedAt: { $gte: since } }],
  })
    .select("courier")
    .lean();

  const courierCount = {};
  for (const o of delivered) {
    const c = cleanCourierName(o.courier);
    if (c) courierCount[c] = (courierCount[c] || 0) + 1;
  }
  const topCourier = Object.entries(courierCount).sort((a, b) => b[1] - a[1])[0];

  const ordered = await Order.find({
    ...base,
    createdAt: { $gte: since },
    orderStatus: { $nin: ["cancelled", "refunded", "returned"] },
  })
    .select("items.productId items.slug items.quantity")
    .lean();
  const byProduct = new Map();
  for (const o of ordered) {
    for (const it of o.items || []) {
      const key = it.productId ? String(it.productId) : "";
      if (!key) continue;
      byProduct.set(key, (byProduct.get(key) || 0) + 1);
    }
  }
  const topIds = [...byProduct.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([id]) => id);
  const prods = topIds.length
    ? await Product.find({ ...WEBSITE_PRODUCT_FILTER, _id: { $in: topIds } }).select("name slug").lean()
    : [];
  const topProducts = topIds
    .map((id) => prods.find((p) => String(p._id) === id))
    .filter((p) => p && !shouldDelistFromDiscovery(p))
    .slice(0, 5)
    .map((p) => ({ name: p.name, slug: p.slug }));

  const reviews = await Review.find({ status: "approved", "reviewer.location": cityRx })
    .select("rating title body productName productSlug reviewer.name createdAt")
    .sort({ createdAt: -1 })
    .limit(3)
    .lean();

  return {
    deliveredCount90: delivered.length,
    topCourier: topCourier && topCourier[1] >= 3 ? topCourier[0] : "",
    topProducts,
    reviews: reviews.map((r) => ({
      rating: r.rating,
      title: r.title || "",
      body: String(r.body || "").slice(0, 400),
      productName: r.productName || "",
      productSlug: r.productSlug || "",
      // First name only.
      name: String(r.reviewer?.name || "").trim().split(/\s+/)[0] || "Customer",
    })),
    computedAt: new Date().toISOString(),
  };
}

const cached = unstable_cache(
  async (cityName) => {
    try {
      return await computeCityStats(cityName);
    } catch (e) {
      console.error("[cityStats]", e?.message || e);
      return null;
    }
  },
  ["city-stats-v1"],
  { revalidate: 86400 }
);

export async function getCityStats(cityName) {
  return cached(String(cityName || "").trim());
}

export function cityIsIndexable(stats, cityName = "") {
  if (CITY_ALWAYS_INDEX.includes(String(cityName).trim().toLowerCase())) return true;
  // Unknown (database error) → keep the page as it was (indexable).
  if (!stats) return true;
  return stats.deliveredCount90 >= CITY_MIN_DELIVERED_90D;
}
