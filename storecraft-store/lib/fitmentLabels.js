/**
 * Customer-facing fitment labels mapped from persisted enums.
 * Does not invent fitment — only renames known code values for display.
 *
 * Exact Fit ← specific | vehicle-specific
 * Compatible With Modification ← semi-universal
 * Universal Fit ← universal
 * Unverified ← unverified | unknown
 */

export const FITMENT_CUSTOMER_LABELS = Object.freeze({
  universal: "Universal Fit",
  specific: "Exact Fit",
  "vehicle-specific": "Exact Fit",
  "semi-universal": "Compatible With Modification",
  unverified: "Unverified",
});

/** Normalize legacy aliases toward canonical persisted values. */
export function canonicalFitmentType(raw) {
  const t = String(raw || "").trim().toLowerCase();
  if (t === "vehicle-specific") return "specific";
  if (t === "universal" || t === "specific" || t === "semi-universal" || t === "unverified") {
    return t;
  }
  return "";
}

export function customerFitmentLabel(raw) {
  const canon = canonicalFitmentType(raw) || String(raw || "").trim().toLowerCase();
  if (FITMENT_CUSTOMER_LABELS[canon]) return FITMENT_CUSTOMER_LABELS[canon];
  if (FITMENT_CUSTOMER_LABELS[raw]) return FITMENT_CUSTOMER_LABELS[raw];
  return "Unverified";
}
