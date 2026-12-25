import mongoose from "mongoose";

const attributionTouchSchema = new mongoose.Schema(
  {
    channel: { type: String, default: "", trim: true },
    label: { type: String, default: "", trim: true },
    source: { type: String, default: "", trim: true },
    medium: { type: String, default: "", trim: true },
    campaign: { type: String, default: "", trim: true },
    content: { type: String, default: "", trim: true },
    term: { type: String, default: "", trim: true },
    referrerHost: { type: String, default: "", trim: true },
    landingPath: { type: String, default: "", trim: true },
    detectedAt: { type: Date, default: null },
    detection: { type: String, default: "", trim: true },
    hasGclid: { type: Boolean, default: false },
    hasFbclid: { type: Boolean, default: false },
  },
  { _id: false }
);

const attributionSchema = new mongoose.Schema(
  {
    channel: { type: String, default: "", trim: true, index: true },
    label: { type: String, default: "", trim: true, index: true },
    source: { type: String, default: "", trim: true },
    medium: { type: String, default: "", trim: true },
    campaign: { type: String, default: "", trim: true },
    referrerHost: { type: String, default: "", trim: true },
    landingPath: { type: String, default: "", trim: true },
    firstTouch: { type: attributionTouchSchema, default: null },
    lastTouch: { type: attributionTouchSchema, default: null },
  },
  { _id: false }
);

const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product", default: null },
    /** Optional snapshots from storefront checkout (mobile reorder). Harmless if absent. */
    slug: { type: String, default: "", trim: true },
    variantId: { type: mongoose.Schema.Types.ObjectId, default: null },
    /** Immutable catalogue/pixel ID snapshot captured when the order is placed. */
    articleNo: { type: String, default: "", trim: true },
    name: { type: String, required: true, trim: true },
    image: { type: String, default: "" },
    variation: { type: String, default: "" },
    selectedVariation: { type: Object, default: null },
    selectedAddOns: {
      type: [
        {
          name: { type: String, default: "", trim: true },
          price: { type: Number, default: 0, min: 0 },
        },
      ],
      default: [],
    },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    /** Snapshot of product cost at checkout (admin margin / profit). */
    unitCost: { type: Number, default: 0, min: 0 },
    total: { type: Number, required: true, min: 0 },
    advancePercentRequired: { type: Number, default: 0, min: 0, max: 100 },
  },
  { _id: false }
);

const statusHistoryEntrySchema = new mongoose.Schema(
  {
    status: { type: String, required: true, trim: true },
    changedBy: { type: String, default: "System", trim: true },
    changedAt: { type: Date, default: Date.now },
    note: { type: String, default: "", trim: true },
  },
  { _id: true }
);

const internalNoteSchema = new mongoose.Schema(
  {
    note: { type: String, required: true, trim: true },
    addedBy: { type: String, default: "Admin", trim: true },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const timelineEntrySchema = new mongoose.Schema(
  {
    status: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    timestamp: { type: Date, default: Date.now },
    by: { type: String, default: "system", trim: true },
  },
  { _id: false }
);

const emailHistoryEntrySchema = new mongoose.Schema(
  {
    type: { type: String, default: "order_confirmation", trim: true },
    subject: { type: String, default: "", trim: true },
    to: { type: String, default: "", trim: true },
    sentAt: { type: Date, default: Date.now },
    status: { type: String, enum: ["sent", "failed"], default: "sent" },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    /** Opaque token for guest success-page lookup (storefront). */
    publicAccessToken: { type: String, default: "", trim: true, index: true },
    customer: {
      firstName: { type: String, default: "", trim: true },
      lastName: { type: String, default: "", trim: true },
      name: { type: String, default: "", trim: true },
      email: { type: String, default: "", trim: true },
      phone: { type: String, default: "", trim: true },
      customerId: { type: mongoose.Schema.Types.ObjectId, ref: "Customer", default: null },
    },
    subtotal: { type: Number, default: 0, min: 0 },
    shippingCost: { type: Number, default: 0, min: 0 },
    items: { type: [orderItemSchema], default: [] },
    pricing: {
      subtotal: { type: Number, default: 0, min: 0 },
      discount: { type: Number, default: 0, min: 0 },
      shippingCost: { type: Number, default: 0, min: 0 },
      shippingMethod: { type: String, default: "" },
      shippingZone: { type: String, default: "" },
      total: { type: Number, required: true, min: 0 },
    },
    orderStatus: {
      type: String,
      enum: [
        "pending",
        "confirmed",
        "processing",
        "packed",
        "shipped",
        "delivered",
        "returned",
        "cancelled",
        "refunded",
        "disputed",
      ],
      default: "pending",
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ["unpaid", "paid", "refunded", "partial", "failed"],
      default: "unpaid",
      index: true,
    },
    paymentMethod: {
      type: String,
      enum: [
        "cod",
        "stripe",
        "paypal",
        "jazzcash",
        "easypaisa",
        "bankTransfer",
        "hbl",
        "meezan",
        "ubl",
      ],
      default: "cod",
      trim: true,
    },
    currency: { type: String, default: "PKR" },
    payment: {
      paypalOrderId: { type: String, default: "" },
      paypalCaptureId: { type: String, default: "" },
      transactionId: { type: String, default: "" },
      stripePaymentIntentId: { type: String, default: "" },
      paidAt: { type: Date },
      amount: { type: Number, default: 0 },
      /** Amount already collected when paymentStatus is partial */
      paidAmount: { type: Number, default: 0, min: 0 },
      /** Remaining COD to collect on delivery */
      remainingCod: { type: Number, default: 0, min: 0 },
      /** Advance amount customer must pay before dispatch (e.g. 50% of goods). */
      advanceRequired: { type: Number, default: 0, min: 0 },
      advanceMode: { type: String, default: "", trim: true },
      advanceMaxPercent: { type: Number, default: 0, min: 0, max: 100 },
      /** 2 = COD booking rule (flat Rs booking vs product %). Omit/1 = legacy shipping/%. */
      advancePolicyVersion: { type: Number, default: 0, min: 0 },
    },
    /**
     * Manual bank-transfer / WhatsApp screenshot confirmation audit trail.
     * Set when staff mark payment paid or partial — not freeform notes.
     */
    paymentConfirmation: {
      reference: { type: String, default: "", trim: true },
      confirmedBy: { type: String, default: "", trim: true },
      confirmedAt: { type: Date, default: null },
    },
    shippingAddress: {
      firstName: { type: String, default: "" },
      lastName: { type: String, default: "" },
      name: { type: String, default: "" },
      email: { type: String, default: "" },
      phone: { type: String, default: "" },
      street: { type: String, default: "" },
      street2: { type: String, default: "" },
      line1: { type: String, default: "" },
      line2: { type: String, default: "" },
      address: { type: String, default: "" },
      area: { type: String, default: "" },
      city: { type: String, default: "" },
      state: { type: String, default: "" },
      province: { type: String, default: "" },
      zip: { type: String, default: "" },
      postcode: { type: String, default: "" },
      postalCode: { type: String, default: "" },
      country: { type: String, default: "Pakistan" },
      nif: { type: String, default: "" },
    },
    couponCode: { type: String, default: "", trim: true },
    trackingNumber: { type: String, default: "", trim: true },
    courier: { type: String, default: "Postex", trim: true },
    trackingUrl: { type: String, default: "", trim: true },
    postexLabel: { type: String, default: "", trim: true },
    /** PostEx shipment type used at booking (Normal / Reversed / Replacement / Overland). */
    postexShipType: { type: String, default: "", trim: true },
    /** Exact COD amount and pieces sent to PostEx at booking, so our airbill prints the same. */
    postexCodAmount: { type: Number, default: null },
    postexPieces: { type: Number, default: null },
    /** Cached Run Courier label (base64 PDF) — separate from postexLabel. */
    runCourierLabel: { type: String, default: "", trim: true },
    /** Select API used for Run Courier booking (Trax, TCS, Auto, …). */
    runCourierApi: { type: String, default: "", trim: true },
    /** When the Run Courier shipment was last booked (for Print Labels date filter). */
    runCourierBookedAt: { type: Date, default: null },
    /**
     * Prior AWBs kept when staff rebook or replace tracking (newest push last).
     * Active tracking stays on trackingNumber / tracking.*.
     */
    previousTrackings: {
      type: [
        {
          trackingNumber: { type: String, default: "", trim: true },
          courier: { type: String, default: "", trim: true },
          trackingUrl: { type: String, default: "", trim: true },
          runCourierApi: { type: String, default: "", trim: true },
          bookedAt: { type: Date, default: null },
          replacedAt: { type: Date, default: null },
          replacedBy: { type: String, default: "", trim: true },
          reason: { type: String, default: "rebook", trim: true },
        },
      ],
      default: [],
    },
    shippedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    /**
     * Snapshot written when a courier CPR settlement batch is posted.
     */
    courierSettlement: {
      batchId: { type: mongoose.Schema.Types.ObjectId, default: null },
      cprNumber: { type: String, default: "", trim: true },
      trackingNumber: { type: String, default: "", trim: true },
      codCollected: { type: Number, default: 0 },
      shippingCharges: { type: Number, default: 0 },
      gst: { type: Number, default: 0 },
      deduction4pct: { type: Number, default: 0 },
      netReceived: { type: Number, default: 0 },
      productCogs: { type: Number, default: 0 },
      lineProfit: { type: Number, default: 0 },
      sheetStatus: { type: String, default: "", trim: true },
      postedAt: { type: Date, default: null },
    },
    tracking: {
      number: { type: String, default: "", trim: true },
      carrier: { type: String, default: "", trim: true },
      url: { type: String, default: "", trim: true },
      notifiedAt: { type: Date, default: null },
      lastStatus: { type: String, default: "", trim: true },
      lastStatusAt: { type: Date, default: null },
      currentLocation: { type: String, default: "", trim: true },
      destinationCity: { type: String, default: "", trim: true },
      destinationReceived: { type: Boolean, default: false },
    },
    /**
     * Courier could not deliver (customer not available, refused, address problem…) or the parcel
     * is going back. Set by tracking refreshes; see storecraft-admin/lib/deliveryIssue.js.
     */
    deliveryIssue: { type: mongoose.Schema.Types.Mixed, default: undefined },
    statusHistory: { type: [statusHistoryEntrySchema], default: [] },
    internalNotes: { type: [internalNoteSchema], default: [] },
    stockMoves: { type: [mongoose.Schema.Types.Mixed], default: undefined },
    stockRestoredAt: { type: Date, default: null },
    stockRestoredMoves: { type: [mongoose.Schema.Types.Mixed], default: undefined },
    timeline: { type: [timelineEntrySchema], default: [] },
    emailHistory: { type: [emailHistoryEntrySchema], default: [] },
    /** Freeform ops labels (e.g. needs-callback, wrong-address) — not a fixed enum. */
    tags: { type: [String], default: [], index: true },
    whatsappNotified: { type: Boolean, default: false },
    /**
     * True when the customer tapped Yes on the signed WhatsApp confirm link.
     * Independent of warehouse orderStatus (staff can mark confirmed without this).
     */
    codConfirmed: { type: Boolean, default: false },
    /**
     * Optional first-touch AI referrer attribution (14-day cookie window).
     * Absent on most orders — expected.
     */
    aiAttributedSource: {
      type: String,
      default: "",
      trim: true,
      index: true,
      enum: [
        "",
        "chatgpt",
        "copilot",
        "perplexity",
        "claude",
        "gemini",
        "grok",
        "meta",
        "deepseek",
        "you",
        "google_extended",
        "bing",
        "apple",
        "amazon",
        "bytespider",
        "other_ai",
      ],
    },
    /** Timestamp of the first AI-referrer touch that attributed this order. */
    aiAttributedAt: { type: Date, default: null },
    /**
     * Full multi-channel attribution stamped at checkout.
     * Display Origin = attribution.label (Organic: Google, Direct, Source: Chatgpt.com, …).
     */
    attribution: { type: attributionSchema, default: null },
    /** Customer public IP at checkout (from reverse-proxy headers). */
    customerIp: { type: String, default: "", trim: true, index: true },
    /** Raw User-Agent at checkout (truncated). */
    customerUserAgent: { type: String, default: "", trim: true },
    /** Short device label derived from User-Agent (iPhone, Android, …). */
    customerDevice: { type: String, default: "", trim: true },
    /** Best-effort geo snapshot for the customer IP (city / country / ISP). */
    customerIpGeo: {
      city: { type: String, default: "", trim: true },
      region: { type: String, default: "", trim: true },
      country: { type: String, default: "", trim: true },
      countryCode: { type: String, default: "", trim: true },
      isp: { type: String, default: "", trim: true },
    },
    /** Source walk-in Invoice when created via “Add to orders”. */
    invoiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Invoice",
      default: null,
      index: true,
    },
    invoiceNumber: { type: String, default: "", trim: true, index: true },
    /** Storefront channel stamped at checkout ("site" | "mobile"). No enum: admin never writes it. */
    orderSource: { type: String, default: "", trim: true },
    /** When we last asked for a review after delivery (automatic email or staff on WhatsApp). */
    reviewRequestedAt: { type: Date, default: null },
    /** Admin-typed order sent to GA4 via Measurement Protocol (once). */
    ga4ServerPurchaseAt: { type: Date, default: null },
    /** Details of that request; see lib/reviewRequests.js. Absent until the first one. */
    reviewRequest: {
      emailAt: { type: Date },
      reminderAt: { type: Date },
      whatsappAt: { type: Date },
      /** Customer opened the review page. */
      openedAt: { type: Date },
      reviewedAt: { type: Date },
      /** Customer pressed "don't ask me again". */
      optedOutAt: { type: Date },
      lastTriedAt: { type: Date },
      failCount: { type: Number },
      lastError: { type: String, trim: true },
    },
  },
  { timestamps: true }
);

orderSchema.index({ createdAt: -1 });
orderSchema.index({ orderStatus: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1, createdAt: -1 });
orderSchema.index({ "customer.email": 1 });
orderSchema.index({ "customer.phone": 1 });
orderSchema.index({ whatsappNotified: 1 });
orderSchema.index({ codConfirmed: 1 });
orderSchema.index({ aiAttributedSource: 1, createdAt: -1 });
orderSchema.index({ "attribution.channel": 1, createdAt: -1 });
orderSchema.index({ "attribution.label": 1, createdAt: -1 });
orderSchema.index({ trackingNumber: 1 });
orderSchema.index({ "tracking.number": 1 });
orderSchema.index({ orderNumber: 1 });

/** Display labels that once got saved as the method ("Meezan transfer") → enum key. */
const LEGACY_PAYMENT_METHODS = [
  [/jazz/, "jazzcash"],
  [/easy/, "easypaisa"],
  [/meezan/, "meezan"],
  [/hbl/, "hbl"],
  [/ubl/, "ubl"],
  [/bank|transfer/, "bankTransfer"],
  [/stripe|card/, "stripe"],
  [/paypal/, "paypal"],
  [/cod|cash/, "cod"],
];

// Without this, any save of such a legacy order fails validation (status updates, courier sync).
orderSchema.pre("validate", function normalizeLegacyPaymentMethod() {
  const enumValues = this.schema.path("paymentMethod").enumValues;
  const raw = String(this.paymentMethod || "");
  if (!raw || enumValues.includes(raw)) return;
  const s = raw.toLowerCase();
  const hit = LEGACY_PAYMENT_METHODS.find(([re]) => re.test(s));
  if (hit) this.paymentMethod = hit[1];
});

// Tell the customer's phone app when the status changes (confirmed, shipped, delivered…).
// Covers every way a status changes: staff screens, courier updates, the WhatsApp link.
orderSchema.pre("save", function notePushStatus() {
  this.$locals.pushStatusChanged = !this.isNew && this.isModified("orderStatus");
});
orderSchema.post("save", function sendAppPush(doc) {
  if (!doc.$locals?.pushStatusChanged) return;
  doc.$locals.pushStatusChanged = false;
  const order = doc.toObject();
  import("@/lib/appPush")
    .then(({ sendOrderStatusPush }) => sendOrderStatusPush(order))
    .catch((err) => console.error("[app-push]", err?.message || err));
});

export default mongoose.models.Order || mongoose.model("Order", orderSchema);
