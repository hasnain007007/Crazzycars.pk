/**
 * Active / abandoned storefront carts (synced from the browser).
 * Same collection as storecraft-admin CartSession.
 */
import mongoose from "mongoose";
import crypto from "crypto";

const cartItemSchema = new mongoose.Schema(
  {
    productId: { type: String, default: "" },
    slug: { type: String, default: "" },
    name: { type: String, default: "" },
    image: { type: String, default: "" },
    quantity: { type: Number, default: 1 },
    unitPrice: { type: Number, default: 0 },
    price: { type: Number, default: 0 },
    variantId: { type: String, default: "" },
    variationLabel: { type: String, default: "" },
    selectedOptions: { type: mongoose.Schema.Types.Mixed, default: undefined },
    matchedCombination: { type: mongoose.Schema.Types.Mixed, default: undefined },
    selectedVariation: { type: mongoose.Schema.Types.Mixed, default: undefined },
    selectedAddOns: { type: [mongoose.Schema.Types.Mixed], default: undefined },
    categoryIds: { type: [String], default: undefined },
    requiresVariant: { type: Boolean, default: false },
    articleNo: { type: String, default: "" },
    sku: { type: String, default: "" },
  },
  { _id: false }
);

const reminderSchema = new mongoose.Schema(
  {
    channel: { type: String, enum: ["email", "whatsapp", "push"], default: "email" },
    sentAt: { type: Date, default: Date.now },
    /** "clicked" = the shopper came back through this reminder's link. */
    status: { type: String, enum: ["sent", "failed", "opened", "clicked"], default: "sent" },
    note: { type: String, default: "" },
  },
  { _id: false }
);

const cartSessionSchema = new mongoose.Schema(
  {
    sessionId: { type: String, required: true, unique: true, trim: true },
    recoveryToken: {
      type: String,
      default: () => crypto.randomBytes(24).toString("hex"),
      index: true,
    },
    items: { type: [cartItemSchema], default: [] },
    itemCount: { type: Number, default: 0 },
    subtotal: { type: Number, default: 0 },
    customer: {
      name: { type: String, default: "", trim: true },
      email: { type: String, default: "", trim: true, lowercase: true },
      phone: { type: String, default: "", trim: true },
      phoneValid: { type: Boolean, default: false },
      phoneRaw: { type: String, default: "", trim: true },
    },
    customerId: { type: String, default: "", trim: true, index: true },
    shippingAddress: {
      name: { type: String, default: "", trim: true },
      email: { type: String, default: "", trim: true, lowercase: true },
      phone: { type: String, default: "", trim: true },
      street: { type: String, default: "", trim: true },
      street2: { type: String, default: "", trim: true },
      area: { type: String, default: "", trim: true },
      city: { type: String, default: "", trim: true },
      state: { type: String, default: "", trim: true },
      zip: { type: String, default: "", trim: true },
      country: { type: String, default: "Pakistan", trim: true },
    },
    checkoutStage: {
      type: String,
      enum: ["", "browsing", "cart", "checkout_details", "checkout_payment", "checkout_confirm"],
      default: "",
      index: true,
    },
    status: {
      type: String,
      enum: ["active", "abandoned", "recovered", "dismissed"],
      default: "active",
      index: true,
    },
    lastActivityAt: { type: Date, default: Date.now, index: true },
    abandonedAt: { type: Date, default: null },
    recoveredAt: { type: Date, default: null },
    convertedOrderId: { type: mongoose.Schema.Types.ObjectId, ref: "Order", default: null },
    convertedOrderNumber: { type: String, default: "" },
    reminders: { type: [reminderSchema], default: [] },
    emailReminderCount: { type: Number, default: 0 },
    lastEmailReminderAt: { type: Date, default: null },
    /** Failed sends to this cart's email; we stop after a few (bad or typo'd address). */
    emailFailCount: { type: Number, default: 0 },
    /** Browser notification subscription (Web Push), set when the shopper allows reminders. */
    push: {
      endpoint: { type: String, default: "" },
      p256dh: { type: String, default: "" },
      auth: { type: String, default: "" },
      subscribedAt: { type: Date, default: null },
    },
    pushReminderCount: { type: Number, default: 0 },
    lastPushAt: { type: Date, default: null },
    /** Automatic WhatsApp (Cloud API) reminders; staff messages are logged in `reminders`. */
    whatsappAutoCount: { type: Number, default: 0 },
    lastClickAt: { type: Date, default: null },
    lastClickChannel: { type: String, default: "" },
    lastPath: { type: String, default: "", trim: true },
    userAgent: { type: String, default: "", trim: true },
    /** Soft expiry — Mongo TTL removes old sessions after 45 days of inactivity. */
    expiresAt: { type: Date, default: () => new Date(Date.now() + 45 * 24 * 60 * 60 * 1000) },
  },
  { timestamps: true }
);

cartSessionSchema.index({ status: 1, lastActivityAt: -1 });
cartSessionSchema.index({ "push.endpoint": 1, status: 1 }, { partialFilterExpression: { "push.endpoint": { $gt: "" } } });
cartSessionSchema.index({ "customer.email": 1, status: 1 });
cartSessionSchema.index({ "customer.phone": 1, status: 1 });
cartSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.CartSession || mongoose.model("CartSession", cartSessionSchema);
