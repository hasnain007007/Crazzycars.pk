/**
 * Database side of delivery problems (see deliveryIssue.js for the rules).
 */
import mongoose from "mongoose";
import Order from "@/lib/models/Order.model";
import { hasCapability } from "@/lib/permissions";
import { noteDeliveryIssueFromTracking } from "@/lib/deliveryIssue";

/**
 * After a single-order tracking check on the order page, keep the courier's reason on that
 * order. Only when the tracking number really belongs to it and the user may manage orders.
 * Never throws; returns the stored issue or null.
 */
export async function noteIssueForOrderId(orderId, trackingNumber, live, user) {
  try {
    if (!live?.success || !mongoose.Types.ObjectId.isValid(String(orderId || ""))) return null;
    if (!hasCapability(user, "canManageOrders")) return null;
    const order = await Order.findById(orderId)
      .select("orderNumber orderStatus trackingNumber tracking timeline deliveryIssue")
      .exec();
    if (!order) return null;
    const tn = String(trackingNumber || "").trim();
    const own = [order.trackingNumber, order.tracking?.number].map((v) => String(v || "").trim());
    if (!tn || !own.includes(tn)) return null;
    const result = noteDeliveryIssueFromTracking(order, live, { by: "order-page" });
    if (result.changed) await order.save({ validateModifiedOnly: true });
    return order.deliveryIssue || null;
  } catch (err) {
    console.warn("[delivery-issue] order page note failed:", err?.message || err);
    return null;
  }
}
