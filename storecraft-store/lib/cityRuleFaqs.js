/**
 * Four city FAQs built only from the shipping, COD and returns rules
 * (config/store-policy.js, config/checkout-money.js) and the city page's own
 * delivery-time line (Admin › Settings › City pages).
 */
import { STORE_POLICY } from "@/config/store-policy";
import { COD_ADVANCE_TIERS } from "@/config/checkout-money";

const pkr = (n) => `Rs ${Math.round(Number(n) || 0).toLocaleString("en-PK")}`;

export function cityRuleFaqs(city) {
  const name = city?.name || "your city";
  const ship = STORE_POLICY.shipping;
  const ret = STORE_POLICY.returns;
  const [t1, t2, t3] = COD_ADVANCE_TIERS;
  const lahore = ship.cityETAs?.lahore;
  const days =
    String(city?.slug || "").toLowerCase() === "lahore" && lahore
      ? `Usually ${lahore.minDays}–${lahore.maxDays} working days after dispatch.`
      : String(city?.deliveryDays || "").trim();
  const faqs = [
    {
      question: `How much is delivery to ${name}?`,
      answer: `${pkr(ship.standardFeePKR)} per order, or ${pkr(ship.bulkyFeePKR || 500)} if the order has bulky items (splitters, side skirts, spoilers, floor mats). Body kits have no delivery charge at checkout; you pay the courier's freight when you collect the parcel.`,
    },
    {
      question: `Is Cash on Delivery available in ${name}?`,
      answer: `Yes, on eligible items. You pay a small booking advance first: ${pkr(t1.amount)} for orders under ${pkr(t1.below)}, ${pkr(t2.amount)} under ${pkr(t2.below)}, and ${pkr(t3.amount)} above that. The rest is paid to the rider. Body kits are prepaid.`,
    },
  ];
  if (days) faqs.push({ question: `How long does delivery to ${name} take?`, answer: days });
  faqs.push({
    question: "Can I return an item?",
    answer: `Yes, within ${ret.windowDays} days if the item is defective or we sent the wrong item. You get a full refund and we pay the return shipping. Change-of-mind returns are not accepted.`,
  });
  return faqs;
}
