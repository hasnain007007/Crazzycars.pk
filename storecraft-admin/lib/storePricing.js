/**
 * Sale schedule + effective storefront unit price.
 *
 * Keep in sync with storecraft-store/lib/storePricing.js — admin and the
 * shop are separate apps and do not share a package. A test
 * (tests/admin-store-pricing-parity.test.mjs) checks both give the same price.
 *
 * Rules:
 * - Sale price with schedule disabled / missing → always on (unlimited)
 * - Schedule enabled → respect startDate; endDate optional (no end = unlimited)
 * - A "sale" at or above the regular price is not a sale
 * - Body kits never use salePrice (full regular price only)
 */

import { isBodyKitProduct } from "@/lib/codEligibility";

export function isSaleCurrentlyActive(pricing, now = new Date(), product = null) {
  if (product && isBodyKitProduct(product)) return false;
  if (!pricing) return false;
  const regular = Number(pricing.regularPrice) || 0;
  const sale = Number(pricing.salePrice);
  if (!Number.isFinite(sale) || sale <= 0) return false;
  if (regular > 0 && sale >= regular) return false;

  const sch = pricing.saleSchedule;
  if (!sch?.enabled) return true;

  const t = now instanceof Date ? now.getTime() : Date.now();
  const start = sch.startDate ? new Date(sch.startDate).getTime() : null;
  const end = sch.endDate ? new Date(sch.endDate).getTime() : null;
  if (start && !Number.isNaN(start) && t < start) return false;
  if (end && !Number.isNaN(end) && t > end) return false;
  return true;
}

/**
 * Effective storefront price (sale when active / unscheduled = unlimited).
 * Body kits always charge regularPrice (no sale markdown).
 */
export function effectiveUnitPrice(product) {
  if (!product?.pricing) return 0;
  const regular = Number(product.pricing.regularPrice) || 0;
  if (isBodyKitProduct(product)) return regular;
  const sale = Number(product.pricing.salePrice);
  if (!Number.isFinite(sale) || sale <= 0) return regular;
  if (!isSaleCurrentlyActive(product.pricing, new Date(), product)) return regular;
  return Math.min(regular || sale, sale);
}
