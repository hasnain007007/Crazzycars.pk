/**
 * A starting point for the shop's public reply to a review. The owner edits it before saving;
 * nothing is ever posted automatically. Plain, human words — no promises we can't keep.
 */
function firstName(name) {
  const first = String(name || "").trim().split(/\s+/)[0] || "";
  return first.length > 1 ? first : "";
}

function shortProduct(name) {
  const s = String(name || "").trim();
  if (!s) return "your order";
  return s.length > 60 ? `${s.slice(0, 57).replace(/\s+\S*$/, "")}…` : s;
}

export function suggestedReply(review) {
  const rating = Number(review?.rating) || 0;
  const hi = firstName(review?.reviewer?.name) ? `Thank you, ${firstName(review.reviewer.name)}` : "Thank you";
  const product = shortProduct(review?.productName);
  if (rating >= 5) {
    return `${hi}! We're glad the ${product} is working well for you. Enjoy the drive, and send us a photo on WhatsApp if you get a chance.`;
  }
  if (rating === 4) {
    return `${hi} for the review. Good to hear you're happy with the ${product}. If anything could be better, tell us on WhatsApp — we read every message.`;
  }
  if (rating === 3) {
    return `${hi} for the honest review of the ${product}. We'd like to know what fell short so we can put it right. Please message us on WhatsApp with your order number.`;
  }
  return `${hi} for telling us, and sorry the ${product} let you down. Please message us on WhatsApp with your order number so we can check it and sort it out under our 7-day return policy.`;
}
