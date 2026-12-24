/**
 * Signed link for the customer's delivery reply page:
 *   crazzycars.pk/api/orders/{id}/delivery-reply?t=…
 * The storefront passes it on to the admin route that shows the page and saves the answer.
 */
import { signWaActionToken, verifyWaActionToken } from "@/lib/waActionToken";

export const DELIVERY_REPLY_ACTION = "delivery";
/** A week: couriers hold a parcel a few days before sending it back. */
export const DELIVERY_REPLY_TTL_SEC = 60 * 60 * 24 * 7;

export function buildDeliveryReplyUrl(baseUrl, orderId) {
  const token = signWaActionToken(String(orderId || ""), DELIVERY_REPLY_ACTION, DELIVERY_REPLY_TTL_SEC);
  if (!token || !baseUrl || !orderId) return "";
  return `${String(baseUrl).replace(/\/$/, "")}/api/orders/${orderId}/delivery-reply?t=${encodeURIComponent(token)}`;
}

export function verifyDeliveryReplyToken(token, orderId) {
  return verifyWaActionToken(token, orderId, DELIVERY_REPLY_ACTION);
}
