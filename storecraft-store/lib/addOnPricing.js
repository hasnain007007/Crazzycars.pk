/**
 * Add-ons a shopper ticked on a product (e.g. "Extra Safe Box", "Spoiler paint").
 * Only add-ons the product really offers count, at the price saved on the product:
 * the price sent from the browser or the app is never trusted.
 */
import { roundRupees } from "@/lib/currency";

function addOnName(a) {
  return String(typeof a === "string" ? a : a?.name || "").trim();
}

/** @returns {{ name: string, price: number }[]} in the product's own order, no repeats. */
export function pickAddOns(product, chosen) {
  const offered = Array.isArray(product?.addOns) ? product.addOns : [];
  if (!offered.length || !Array.isArray(chosen) || !chosen.length) return [];
  const wanted = new Set(chosen.map((a) => addOnName(a).toLowerCase()).filter(Boolean));
  const seen = new Set();
  const out = [];
  for (const a of offered) {
    const name = addOnName(a);
    const key = name.toLowerCase();
    if (!name || !wanted.has(key) || seen.has(key)) continue;
    seen.add(key);
    out.push({ name, price: Math.max(0, roundRupees(Number(a?.price) || 0)) });
  }
  return out;
}

export function addOnsTotal(list) {
  return roundRupees((list || []).reduce((sum, a) => sum + (Number(a?.price) || 0), 0));
}

/** Same choice, same cart line: used to keep "with Safe Box" apart from "without". */
export function addOnsKey(list) {
  return (Array.isArray(list) ? list : [])
    .map((a) => addOnName(a).toLowerCase())
    .filter(Boolean)
    .sort()
    .join("+");
}
