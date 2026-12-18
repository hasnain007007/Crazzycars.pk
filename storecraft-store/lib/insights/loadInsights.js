/**
 * Loads the 2026 order figures for the insights page. Recalculated once a day.
 * Only date, city, payment method, total and product ids are read from orders.
 */
import { unstable_cache } from "next/cache";
import { summarizeInsights } from "@/lib/insights/summarize";

export const INSIGHTS_PATH = "/insights/car-accessories-pakistan-2026";
const PERIOD_START = new Date("2026-01-01T00:00:00+05:00");

async function compute() {
  const [{ dbConnect }, { default: Order }, { default: Product }, { default: Category }] = await Promise.all([
    import("@/lib/db"),
    import("@/lib/models/Order.model"),
    import("@/lib/models/Product.model"),
    import("@/lib/models/Category.model"),
  ]);
  await dbConnect();
  const rows = await Order.find({
    isDemo: { $ne: true },
    createdAt: { $gte: PERIOD_START },
    orderStatus: { $nin: ["cancelled"] },
  })
    .select("createdAt shippingAddress.city paymentMethod pricing.total total items.productId")
    .lean();

  const ids = [...new Set(rows.flatMap((o) => (o.items || []).map((i) => String(i.productId || "")).filter(Boolean)))];
  const products = ids.length
    ? await Product.find({ _id: { $in: ids } })
        .select("categories vehicleCompatibility.type vehicleCompatibility.vehicles.make vehicleCompatibility.vehicles.model")
        .lean()
    : [];
  const cats = await Category.find({}).select("name parentCategory").lean();
  const catById = new Map(cats.map((c) => [String(c._id), c]));

  const productInfo = new Map();
  for (const p of products) {
    const linked = (p.categories || []).map((id) => catById.get(String(id))).filter(Boolean);
    // Most specific shelf: a category with a parent beats a top-level one.
    const type = (linked.find((c) => c.parentCategory) || linked[0])?.name || "";
    const v = p.vehicleCompatibility?.type === "universal" ? null : p.vehicleCompatibility?.vehicles?.[0];
    const car = v?.make && v?.model ? `${v.make} ${v.model}`.trim() : "";
    productInfo.set(String(p._id), { car, type });
  }

  const orders = rows.map((o) => ({
    createdAt: o.createdAt,
    city: o.shippingAddress?.city || "",
    paymentMethod: o.paymentMethod || "",
    total: Number(o.pricing?.total ?? o.total) || 0,
    productKeys: (o.items || []).map((i) => String(i.productId || "")).filter(Boolean),
  }));
  const last = rows.reduce((m, o) => (o.createdAt > m ? o.createdAt : m), PERIOD_START);
  return {
    ...summarizeInsights(orders, productInfo, { from: PERIOD_START.toISOString(), to: new Date(last).toISOString() }),
    computedAt: new Date().toISOString(),
  };
}

export const getInsights = unstable_cache(
  async () => {
    try {
      return await compute();
    } catch (e) {
      console.error("[insights]", e?.message || e);
      return null;
    }
  },
  ["insights-2026-v1"],
  { revalidate: 86_400 }
);

export async function insightsPublished() {
  try {
    const [{ dbConnect }, { default: Settings, SETTINGS_SINGLETON_KEY }] = await Promise.all([
      import("@/lib/db"),
      import("@/lib/models/Settings.model"),
    ]);
    await dbConnect();
    const s =
      (await Settings.findOne({ singletonKey: SETTINGS_SINGLETON_KEY }).select("seo.insightsPublished").lean()) ||
      (await Settings.findOne({}).select("seo.insightsPublished").lean());
    return s?.seo?.insightsPublished === true;
  } catch {
    return false;
  }
}
