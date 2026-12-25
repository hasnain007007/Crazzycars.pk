/**
 * Order updates sent to the CrazzyCars phone app (Expo push service).
 * Called after an order's status changes, from any screen, courier update or link.
 * Never throws and never delays the save: a failed notification only gets logged.
 */

const EXPO_SEND_URL = "https://exp.host/--/api/v2/push/send";
const STORE_URL = "https://crazzycars.pk";
const WHATSAPP = "0328 4010007";

function courierName(order) {
  const raw = String(order?.courier || order?.tracking?.carrier || "").trim();
  if (!raw) return "";
  if (/postex/i.test(raw)) return "PostEx";
  if (/leopard/i.test(raw)) return "Leopards";
  if (/run/i.test(raw)) return "RunCourier";
  if (/tcs/i.test(raw)) return "TCS";
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

/** Title and text for a status the customer should hear about; null for the rest. */
export function orderPushMessage(order) {
  const num = String(order?.orderNumber || "").trim() || "Your order";
  const status = String(order?.orderStatus || "").toLowerCase();
  switch (status) {
    case "confirmed":
      return { title: "Order confirmed", body: `${num} is confirmed. We'll let you know when it ships.` };
    case "shipped": {
      const courier = courierName(order);
      const track = String(order?.trackingNumber || order?.tracking?.number || "").trim();
      const by = courier ? ` with ${courier}` : "";
      return {
        title: "Your order is on its way",
        body: `${num} has been sent${by}.${track ? ` Tracking number: ${track}.` : ""}`,
      };
    }
    case "delivered":
      return { title: "Delivered", body: `${num} has been delivered. Thank you for shopping with CrazzyCars!` };
    case "cancelled":
      return { title: "Order cancelled", body: `${num} has been cancelled. Questions? WhatsApp us on ${WHATSAPP}.` };
    case "refunded":
      return { title: "Refund sent", body: `The refund for ${num} has been sent.` };
    default:
      return null;
  }
}

export function isExpoPushToken(token) {
  return /^Expo(nent)?PushToken\[[^\]]+\]$/.test(String(token || "").trim());
}

/** One message per phone; tapping it opens the order in the app. */
export function buildPushMessages(order, tokens) {
  const msg = orderPushMessage(order);
  if (!msg) return [];
  const orderId = String(order?._id || "");
  return [...new Set((tokens || []).filter(isExpoPushToken))].map((to) => ({
    to,
    title: msg.title,
    body: msg.body,
    sound: "default",
    channelId: "default",
    data: { url: `${STORE_URL}/orders/${orderId}`, orderId },
  }));
}

/** Phones that told Expo they no longer take notifications (app removed, etc.). */
export function deadTokens(messages, tickets) {
  return (tickets || [])
    .map((t, i) => (t?.status === "error" && t?.details?.error === "DeviceNotRegistered" ? messages[i]?.to : null))
    .filter(Boolean);
}

export async function sendOrderStatusPush(order, { fetchImpl = fetch } = {}) {
  try {
    if (process.env.APP_PUSH_DISABLED === "1") return { sent: 0 };
    const customerId = order?.customer?.customerId;
    if (!customerId || !orderPushMessage(order)) return { sent: 0 };
    const [{ dbConnect }, { default: MobileDevice }] = await Promise.all([
      import("@/lib/db"),
      import("@/lib/models/MobileDevice.model"),
    ]);
    await dbConnect();
    const devices = await MobileDevice.find({ customerId }).select("token").lean();
    const messages = buildPushMessages(order, devices.map((d) => d.token));
    if (!messages.length) return { sent: 0 };

    const headers = { "Content-Type": "application/json", Accept: "application/json" };
    if (process.env.EXPO_ACCESS_TOKEN) headers.Authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`;
    const res = await fetchImpl(process.env.APP_PUSH_SEND_URL || EXPO_SEND_URL, {
      method: "POST",
      headers,
      body: JSON.stringify(messages.slice(0, 100)),
      signal: AbortSignal.timeout(10000),
    });
    const json = await res.json().catch(() => ({}));
    const dead = deadTokens(messages, json?.data);
    if (dead.length) await MobileDevice.deleteMany({ token: { $in: dead } });
    if (!res.ok) console.error("[app-push] Expo answered", res.status, JSON.stringify(json).slice(0, 300));
    return { sent: messages.length, removed: dead.length };
  } catch (err) {
    console.error("[app-push] not sent:", err?.message || err);
    return { sent: 0, error: true };
  }
}
