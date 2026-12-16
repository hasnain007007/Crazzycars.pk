import { formatPrice } from "./currency.js";

/** Opens WhatsApp with the product already written, so the buyer only presses send. */
export function whatsappOrderUrl({ name, slug, price, qty = 1, options = {} }) {
  const picked = Object.entries(options || {})
    .filter(([, v]) => v != null && String(v).trim())
    .map(([k, v]) => `${k}: ${v}`)
    .join(", ");
  const lines = [
    "Assalam o Alaikum, I want to order:",
    `${name}${picked ? ` (${picked})` : ""}`,
    `Quantity: ${qty}`,
    ...(Number(price) > 0 ? [`Price: ${formatPrice(price)} each`] : []),
    `https://crazzycars.pk/${slug}`,
  ];
  return `https://wa.me/923284010007?text=${encodeURIComponent(lines.join("\n"))}`;
}
