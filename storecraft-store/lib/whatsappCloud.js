/**
 * Copy of storecraft-admin/lib/whatsappCloud.js (the shop sends automatic cart reminders
 * from its cron). Keep both in step; tests/cart-reminders.test.mjs checks they match.
 *
 * WhatsApp Business Platform (Cloud API) — send approved TEMPLATE messages from the server,
 * so staff can message every abandoned cart with one button (no WhatsApp app needed).
 *
 * Configured only by environment variables (secrets never go in the database / repo):
 *   WHATSAPP_CLOUD_TOKEN        permanent System User access token (Meta Business settings)
 *   WHATSAPP_PHONE_NUMBER_ID    the sending number's Phone Number ID (WhatsApp Manager → API setup)
 *   WHATSAPP_CART_TEMPLATE      approved template name   (default: cart_reminder)
 *   WHATSAPP_TEMPLATE_LANG      template language code   (default: en)
 *   WHATSAPP_GRAPH_VERSION      Graph API version        (default: v23.0)
 *   WHATSAPP_GRAPH_BASE         API host (default https://graph.facebook.com; tests point it at a mock)
 *
 * The cart template must have 3 body variables and 1 URL button with a dynamic suffix:
 *   body:   {{1}} customer name · {{2}} items summary · {{3}} cart total (Rs)
 *   button: https://crazzycars.pk/checkout?recover={{1}}   (we pass the recovery token)
 * Meta charges per delivered template message (marketing rate for PK) — see WhatsApp Manager.
 */

export const CART_TEMPLATE_DEFAULT = "cart_reminder";

export function whatsappCloudConfig() {
  const token = String(process.env.WHATSAPP_CLOUD_TOKEN || "").trim();
  const phoneNumberId = String(process.env.WHATSAPP_PHONE_NUMBER_ID || "").trim();
  return {
    configured: Boolean(token && phoneNumberId),
    token,
    phoneNumberId,
    template: String(process.env.WHATSAPP_CART_TEMPLATE || CART_TEMPLATE_DEFAULT).trim(),
    trackingTemplate: String(process.env.WHATSAPP_TRACKING_TEMPLATE || "").trim(),
    lang: String(process.env.WHATSAPP_TEMPLATE_LANG || "en").trim(),
    version: String(process.env.WHATSAPP_GRAPH_VERSION || "v23.0").trim(),
    base: String(process.env.WHATSAPP_GRAPH_BASE || "https://graph.facebook.com").trim().replace(/\/$/, ""),
  };
}

/**
 * Optional shipping/tracking template (CS-001).
 * Body vars: {{1}} name · {{2}} order number · {{3}} tracking number
 * Requires Meta-approved template named by WHATSAPP_TRACKING_TEMPLATE.
 */
export function buildTrackingNotifyPayload(
  { toDigits, name, orderNumber, trackingNumber },
  cfg = whatsappCloudConfig()
) {
  if (!cfg.trackingTemplate) return null;
  return {
    messaging_product: "whatsapp",
    to: String(toDigits || "").replace(/\D/g, ""),
    type: "template",
    template: {
      name: cfg.trackingTemplate,
      language: { code: cfg.lang },
      components: [
        {
          type: "body",
          parameters: [
            { type: "text", text: cleanTemplateParam(name || "there", 40) },
            { type: "text", text: cleanTemplateParam(orderNumber || "-", 40) },
            { type: "text", text: cleanTemplateParam(trackingNumber || "-", 40) },
          ],
        },
      ],
    },
  };
}

/** Template text params must be non-empty, single-line and reasonably short (Meta rejects newlines/tabs). */
export function cleanTemplateParam(value, max = 60) {
  const s = String(value ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/ {4,}/g, "   ")
    .trim();
  const out = s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
  return out || "-";
}

/** "Corolla door trims" or "Corolla door trims + 2 more" */
export function cartItemsSummary(items) {
  const list = Array.isArray(items) ? items : [];
  if (!list.length) return "your items";
  const first = cleanTemplateParam(list[0]?.name || "your item", 48);
  return list.length > 1 ? `${first} + ${list.length - 1} more` : first;
}

/** Build the Cloud API request body for the cart reminder template. */
export function buildCartReminderPayload({ toDigits, name, items, subtotal, recoveryToken }, cfg = whatsappCloudConfig()) {
  const total = Math.round(Number(subtotal) || 0).toLocaleString("en-PK");
  return {
    messaging_product: "whatsapp",
    to: String(toDigits || "").replace(/\D/g, ""),
    type: "template",
    template: {
      name: cfg.template,
      language: { code: cfg.lang },
      components: [
        {
          type: "body",
          parameters: [
            { type: "text", text: cleanTemplateParam(name || "there", 40) },
            { type: "text", text: cartItemsSummary(items) },
            { type: "text", text: cleanTemplateParam(total, 20) },
          ],
        },
        {
          type: "button",
          sub_type: "url",
          index: "0",
          parameters: [{ type: "text", text: String(recoveryToken || "") }],
        },
      ],
    },
  };
}

/**
 * Send one template message. Returns { ok, messageId?, error? } — never throws.
 */
export async function sendWhatsAppTemplate(payload, cfg = whatsappCloudConfig()) {
  if (!cfg.configured) return { ok: false, error: "WhatsApp API is not configured." };
  try {
    const res = await fetch(
      `${cfg.base || "https://graph.facebook.com"}/${encodeURIComponent(cfg.version)}/${encodeURIComponent(cfg.phoneNumberId)}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      }
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json?.error) {
      const e = json?.error || {};
      return { ok: false, error: String(e.error_user_msg || e.message || `HTTP ${res.status}`).slice(0, 200) };
    }
    return { ok: true, messageId: String(json?.messages?.[0]?.id || "") };
  } catch (err) {
    return { ok: false, error: String(err?.message || "Network error").slice(0, 200) };
  }
}
