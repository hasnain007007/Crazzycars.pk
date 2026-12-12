/**
 * The order pipeline as Mongo filters, shared by the orders list (views + counts) and the
 * sidebar badge, so both always count the same orders.
 *
 *   To confirm → Advance due → Ready to send → With courier (stuck 10+ days) → Returned → Ask for review
 */
import { awaitingBookingAdvanceMongoFilter } from "@/lib/codAdvanceGate";

export const STUCK_SHIPPED_DAYS = 10;

/** @param {Date} now */
export function orderPipelineFilters(now = new Date()) {
  const t = now.getTime();
  const stuckCutoff = new Date(t - STUCK_SHIPPED_DAYS * 86_400_000);
  return {
    awaitingCustomer: { orderStatus: "pending", codConfirmed: { $ne: true } },
    advanceUnpaid: awaitingBookingAdvanceMongoFilter(),
    toShip: {
      $and: [
        {
          $or: [
            { orderStatus: { $in: ["confirmed", "processing", "packed"] } },
            { orderStatus: "pending", codConfirmed: true },
          ],
        },
        { $nor: [awaitingBookingAdvanceMongoFilter()] },
      ],
    },
    withCourier: { orderStatus: "shipped" },
    stuck: {
      orderStatus: "shipped",
      $or: [{ shippedAt: { $lt: stuckCutoff } }, { shippedAt: null, createdAt: { $lt: stuckCutoff } }],
    },
    returned: { orderStatus: "returned", updatedAt: { $gte: new Date(t - 30 * 86_400_000) } },
    // Ask for reviews: delivered in the last 45 days and not asked yet.
    reviewDue: {
      orderStatus: "delivered",
      updatedAt: { $gte: new Date(t - 45 * 86_400_000) },
      reviewRequestedAt: null, // also matches orders without the field
    },
  };
}
