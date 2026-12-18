/**
 * Server-side GA4 `purchase` for orders typed into the admin (walk-in, WhatsApp, phone).
 * Those buyers never reach the website's thank-you page, so GA4 would not count them.
 *
 * Sends ONLY when both are set:
 *   - GA4_API_SECRET (server environment; Measurement Protocol secret — never in the repo)
 *   - the GA4 Measurement ID (Admin → Settings → SEO, or GA4_MEASUREMENT_ID env)
 * Each order is sent at most once (Order.ga4ServerPurchaseAt), keyed by transaction_id.
 */
import Order from "@/lib/models/Order.model";
import Settings, { SETTINGS_SINGLETON_KEY } from "@/lib/models/Settings.model";

export function buildAdminPurchasePayload(order) {
  const items = (order.items || []).slice(0, 200).map((it) => ({
    item_id: String(it.productId || it.name || "custom").slice(0, 100),
    item_name: String(it.name || "Item").slice(0, 100),
    ...(it.variation ? { item_variant: String(it.variation).slice(0, 100) } : {}),
    price: Number(it.unitPrice) || 0,
    quantity: Number(it.quantity) || 1,
  }));
  return {
    // No browser cookie exists for these buyers; one stable id per order keeps GA4 happy.
    client_id: `admin.${String(order._id)}`,
    non_personalized_ads: true,
    events: [
      {
        name: "purchase",
        params: {
          transaction_id: String(order.orderNumber),
          currency: "PKR",
          value: Number(order.pricing?.total ?? order.total) || 0,
          shipping: Number(order.pricing?.shippingCost) || 0,
          order_source: "admin",
          items,
        },
      },
    ],
  };
}

async function measurementId() {
  const fromEnv = String(process.env.GA4_MEASUREMENT_ID || "").trim();
  if (fromEnv) return fromEnv;
  const s =
    (await Settings.findOne({ singletonKey: SETTINGS_SINGLETON_KEY }).select("seo.googleAnalyticsId").lean().catch(() => null)) ||
    (await Settings.findOne({}).select("seo.googleAnalyticsId").lean().catch(() => null));
  const id = String(s?.seo?.googleAnalyticsId || "").trim();
  return /^G-[A-Z0-9]+$/i.test(id) ? id : "";
}

/** Never throws; never blocks the sale. Returns a short status for logs. */
export async function sendAdminPurchaseToGa4(order) {
  try {
    const secret = String(process.env.GA4_API_SECRET || "").trim();
    if (!secret || !order?._id) return "skipped: no GA4_API_SECRET";
    const mid = await measurementId();
    if (!mid) return "skipped: no measurement id";
    // Claim the order first so two requests can't both send it.
    const claimed = await Order.updateOne(
      { _id: order._id, ga4ServerPurchaseAt: null },
      { $set: { ga4ServerPurchaseAt: new Date() } },
      { timestamps: false }
    );
    if (!claimed.modifiedCount) return "skipped: already sent";
    const url = `https://www.google-analytics.com/mp/collect?measurement_id=${encodeURIComponent(mid)}&api_secret=${encodeURIComponent(secret)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildAdminPurchasePayload(order)),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      await Order.updateOne({ _id: order._id }, { $set: { ga4ServerPurchaseAt: null } }, { timestamps: false });
      return `failed: ${res.status}`;
    }
    return "sent";
  } catch (e) {
    return `failed: ${String(e?.message || e).slice(0, 80)}`;
  }
}
