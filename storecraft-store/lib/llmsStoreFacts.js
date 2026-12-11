/**
 * "## Store facts" block of /llms.txt (and llms-full.txt, which embeds it).
 * Phone, WhatsApp, email, hours and delivery come only from config/business-facts.js.
 */
import { BUSINESS_FACTS, hoursLine } from "../config/business-facts.js";
import { STORE_NAP } from "../config/store-nap.js";
import { STORE_POLICY } from "../config/store-policy.js";
import { COD_LINE, PREPAID_LINE, TRUST_LINE } from "./paymentCopy.js";

export function llmsShopAddress() {
  return [
    STORE_NAP.streetAddress,
    STORE_NAP.addressLocality,
    STORE_NAP.addressRegion,
    STORE_NAP.postalCode,
  ]
    .filter(Boolean)
    .join(", ");
}

/** @returns {string[]} markdown bullet lines */
export function llmsStoreFactsLines() {
  const f = BUSINESS_FACTS;
  const shopAddress = llmsShopAddress();
  return [
    "- Founded: 2023",
    `- Shop: Gujranwala, Punjab (${shopAddress})`,
    `- ${TRUST_LINE}`,
    `- Delivery: nationwide via courier. Rs ${f.delivery.standardFeePKR} regular, Rs ${f.delivery.bulkyFeePKR} if the order has bulky items (splitters, side skirts, spoilers, floor mats). No free-delivery offer. ${f.delivery.bodyKit.summary}`,
    `- Payment: ${COD_LINE}; body kits — ${PREPAID_LINE}.`,
    `- Returns: within ${STORE_POLICY.returns.windowDays} days only if the item is defective or the wrong item was shipped (full refund). No change-of-mind returns.`,
    `- Hours: ${hoursLine()}`,
    `- Call: ${f.telephoneDisplay} (E.164 ${f.telephone})`,
    `- Contact: WhatsApp ${f.whatsapp.local} (E.164 ${f.whatsapp.e164}) · ${f.email} · ${shopAddress}`,
  ];
}
