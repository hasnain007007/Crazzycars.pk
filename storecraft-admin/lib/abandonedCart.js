/**
 * Helpers for abandoned-cart admin UI and WhatsApp messages.
 */
import { formatAdminPrice } from "@/lib/currency";
import { getStorefrontBaseUrl } from "@/lib/storefrontUrl";
import { buildWhatsAppMessage } from "@/lib/whatsappTemplates";

/**
 * Mark idle active carts (with items) as abandoned.
 * Same rules as storecraft-store markIdleCartsAbandoned — contact not required.
 */
export async function markIdleCartsAbandoned(CartSession, opts = {}) {
  const abandonMs = Math.max(15, Number(opts.abandonAfterMinutes) || 60) * 60 * 1000;
  const cutoff = new Date(Date.now() - abandonMs);
  const now = new Date();
  const result = await CartSession.updateMany(
    {
      status: "active",
      itemCount: { $gt: 0 },
      lastActivityAt: { $lte: cutoff },
    },
    {
      $set: { status: "abandoned", abandonedAt: now },
    }
  );
  return { modifiedCount: result.modifiedCount || 0, cutoff };
}

/** True when session has any staff-usable contact channel. */
export function abandonedCartHasContact(cart) {
  const phone = String(cart?.customer?.phone || cart?.shippingAddress?.phone || "").trim();
  const email = String(cart?.customer?.email || cart?.shippingAddress?.email || "").trim();
  const name = String(cart?.customer?.name || cart?.shippingAddress?.name || "").trim();
  return Boolean(phone || (email && email.includes("@") && !email.startsWith("guest+")) || name);
}

/** List/header label — falls back to first item so empty-PII rows stay scannable. */
export function abandonedCartDisplayName(cart) {
  const name = String(cart?.customer?.name || cart?.shippingAddress?.name || "").trim();
  if (name) return name;
  const phone = String(cart?.customer?.phone || cart?.shippingAddress?.phone || "").trim();
  if (phone) return phone;
  const email = String(cart?.customer?.email || cart?.shippingAddress?.email || "").trim();
  if (email) return email;
  const first = cart?.items?.[0]?.name;
  if (first) return `Guest · ${first}`;
  return "Guest cart";
}

/** Real customer name only — never invent from product title (detail modal Name row). */
export function abandonedCartCustomerName(cart) {
  return String(cart?.customer?.name || cart?.shippingAddress?.name || "").trim();
}

export const DEFAULT_ABANDONED_CART_WHATSAPP = {
  enabled: true,
  template: `Assalam o Alaikum {customerName}! 🚗

You left items in your *Crazzycars.pk* cart:

🛍️ *Items:*
{itemsList}

💰 *Cart total:* Rs. {subtotal}

Complete your order here:
{recoverUrl}

Need help? Call {storePhone}

Shukriya — Crazzycars.pk ✨`,
};

export function recoveryCheckoutUrl(token) {
  const base = getStorefrontBaseUrl().replace(/\/$/, "") || "https://crazzycars.pk";
  return `${base}/checkout?recover=${encodeURIComponent(token || "")}`;
}

export function formatCartItemsList(items) {
  return (items || [])
    .map((i) => {
      const label = i.variationLabel ? ` (${i.variationLabel})` : "";
      const line = formatAdminPrice((Number(i.unitPrice) || 0) * (Number(i.quantity) || 1));
      return `• ${i.name}${label} × ${i.quantity} — ${line}`;
    })
    .join("\n");
}

export function getAbandonedCartWhatsAppMessage(cart, settings = {}) {
  const tpl =
    settings?.whatsappTemplates?.abandonedCart?.template ||
    DEFAULT_ABANDONED_CART_WHATSAPP.template;
  const name = String(cart?.customer?.name || "").trim() || "there";
  const phone = String(settings?.whatsapp?.phone || settings?.general?.phone || "").trim();
  return buildWhatsAppMessage(tpl, {
    customerName: name,
    customerPhone: cart?.customer?.phone || "",
    itemsList: formatCartItemsList(cart?.items),
    subtotal: String(Math.round(Number(cart?.subtotal) || 0).toLocaleString("en-PK")),
    itemCount: String(cart?.itemCount || 0),
    recoverUrl: recoveryCheckoutUrl(cart?.recoveryToken),
    storePhone: phone || "—",
    storeName: settings?.general?.storeName || "Crazzycars.pk",
  });
}

export function serializeCartSession(doc) {
  if (!doc) return null;
  const o = typeof doc.toObject === "function" ? doc.toObject() : doc;
  return {
    id: String(o._id),
    sessionId: o.sessionId,
    recoveryToken: o.recoveryToken,
    items: o.items || [],
    itemCount: o.itemCount || 0,
    subtotal: o.subtotal || 0,
    customer: o.customer || {},
    customerId: o.customerId || "",
    shippingAddress: o.shippingAddress || {},
    checkoutStage: o.checkoutStage || "",
    status: o.status,
    lastActivityAt: o.lastActivityAt,
    abandonedAt: o.abandonedAt,
    recoveredAt: o.recoveredAt,
    convertedOrderId: o.convertedOrderId ? String(o.convertedOrderId) : null,
    convertedOrderNumber: o.convertedOrderNumber || "",
    reminders: o.reminders || [],
    emailReminderCount: o.emailReminderCount || 0,
    lastEmailReminderAt: o.lastEmailReminderAt,
    /** Shopper allowed phone notifications for this cart (the subscription itself stays private). */
    pushOn: Boolean(o.push?.endpoint),
    pushReminderCount: o.pushReminderCount || 0,
    lastClickAt: o.lastClickAt || null,
    lastClickChannel: o.lastClickChannel || "",
    lastPath: o.lastPath || "",
    userAgent: o.userAgent || "",
    expiresAt: o.expiresAt || null,
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
    recoverUrl: recoveryCheckoutUrl(o.recoveryToken),
  };
}
