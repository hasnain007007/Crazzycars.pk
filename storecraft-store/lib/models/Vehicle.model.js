/**
 * Vehicle model — Shop by Car generations (Make → Model → Year).
 * Products link via compatibleVehicles: [ObjectId].
 * Universal products are not auto-included on car pages — add them explicitly.
 */
import mongoose from "mongoose";

const vehicleSchema = new mongoose.Schema(
  {
    make: { type: String, required: true, trim: true },
    /** Store segment: "car" (default, includes legacy docs without the field) or "bike". */
    segment: { type: String, enum: ["car", "bike"], default: "car", index: true },
    model: { type: String, required: true, trim: true },
    generation: { type: String, default: "" },
    displayName: { type: String, required: true },
    yearFrom: { type: Number, required: true },
    yearTo: { type: Number, default: null },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    /** Car Catalog nested model.slug — Shop by Car often navigates with this. */
    catalogModelSlug: { type: String, default: "", trim: true, lowercase: true, index: true },
    image: { type: String, default: "" },
    metaTitle: { type: String, default: "" },
    metaDescription: { type: String, default: "" },
    shopifyHandle: { type: String, default: "" },
    shopifyId: { type: String, default: "" },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
    /** Bumped when admin edits car SEO/copy — used for sitemap lastmod. */
    contentUpdatedAt: { type: Date, default: null },
    /** Owner-written car page content (each shows only when filled). */
    pageIntro: { type: String, default: "" },
    buyingGuide: { type: String, default: "" },
    faq: { type: [{ question: String, answer: String }], default: [] },
    variantsNote: { type: String, default: "" },
    popularUpgrades: { type: [String], default: [] },
    /** Owner's waiting draft. Never loaded by the website or its public data feeds. */
    seoDraft: { type: mongoose.Schema.Types.Mixed, select: false },
  },
  { timestamps: true }
);

vehicleSchema.index({ make: 1, model: 1, yearFrom: 1 });
vehicleSchema.index({ make: 1, isActive: 1, sortOrder: 1 });

/**
 * Website = car store: reads that do not name a segment only see cars (and legacy docs without
 * the field), so /cars pages, Shop by Car, sitemaps and fitment never pick up bikes by accident.
 * Code that serves bikes (the app's Bikes store) must pass a `segment` condition explicitly,
 * e.g. ANY_SEGMENT from lib/segment.js.
 */
function defaultToCars() {
  const filter = this.getFilter();
  if (!Object.prototype.hasOwnProperty.call(filter, "segment")) {
    this.where({ segment: { $in: ["car", null] } });
  }
}
vehicleSchema.pre(["find", "findOne", "countDocuments", "distinct", "findOneAndUpdate"], defaultToCars);

vehicleSchema.methods.matchesYear = function matchesYear(year) {
  const to = this.yearTo || new Date().getFullYear() + 1;
  return year >= this.yearFrom && year <= to;
};

export default mongoose.models.Vehicle || mongoose.model("Vehicle", vehicleSchema);
