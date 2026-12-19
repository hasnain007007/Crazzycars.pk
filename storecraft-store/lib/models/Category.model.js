/**
 * Category model for catalog hierarchy, SEO, and merchandising flags.
 */
import mongoose from "mongoose";

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    /** Store segment: "car" (default, includes legacy docs without the field) or "bike". */
    segment: { type: String, enum: ["car", "bike"], default: "car", index: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    /** Primary parent (admin UI / breadcrumbs). Empty = top-level. */
    parentCategory: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      default: null,
    },
    /**
     * Multi-parent support (AutoJin-style: e.g. Side Mirror Covers under Exterior + Carbon Fiber).
     * Prefer this for mega-menu trees; keep parentCategory as the first / primary parent.
     */
    parents: [{ type: mongoose.Schema.Types.ObjectId, ref: "Category" }],
    /** Mirrors admin catalog — used for breadcrumbs when synced from same DB */
    ancestors: [{ type: mongoose.Schema.Types.ObjectId, ref: "Category" }],
    level: { type: Number, default: 0 },
    sortOrder: { type: Number, default: 0 },
    description: { type: String, default: "", trim: true },
    shortDescription: { type: String, default: "", trim: true },
    image: {
      url: { type: String, default: "" },
      publicId: { type: String, default: "" },
      altText: { type: String, default: "" },
      title: { type: String, default: "" },
    },
    /** Optional collage images for category page banner (left / mid / right). */
    bannerImages: {
      type: [
        {
          url: { type: String, default: "" },
          publicId: { type: String, default: "" },
          altText: { type: String, default: "" },
          title: { type: String, default: "" },
        },
      ],
      default: [],
    },
    /** Small icon URL for mega-menu rows */
    icon: { type: String, default: "" },
    status: {
      type: String,
      enum: ["active", "inactive", "draft"],
      default: "active",
      index: true,
    },
    isTopCategory: { type: Boolean, default: false },
    featured: { type: Boolean, default: false },
    /** Legacy/admin alias — same DB may use either field */
    isFeatured: { type: Boolean, default: false },
    showInNav: { type: Boolean, default: false },
    showInFooter: { type: Boolean, default: false },
    showOnHomepage: { type: Boolean, default: false },
    homepageOrder: { type: Number, default: 0 },
    homepageIcon: { type: String, default: "" },
    seo: {
      metaTitle: { type: String, default: "" },
      metaDescription: { type: String, default: "" },
      metaKeywords: { type: [String], default: [] },
    },
    /** Optional admin FAQ items — rendered on category page + FAQPage JSON-LD. */
    faq: {
      type: [
        {
          question: { type: String, default: "", trim: true },
          answer: { type: String, default: "", trim: true },
        },
      ],
      default: [],
    },
    /**
     * Crawlable “Related guide” strip on category pages.
     * Populated incrementally when a matching blog post goes live (Mongo write).
     */
    relatedGuides: {
      type: [
        {
          title: { type: String, default: "", trim: true },
          href: { type: String, default: "", trim: true },
        },
      ],
      default: [],
    },
    /** Shopify collection mapping (migration) */
    bottomContent: { type: String, default: "" },
    /** Owner's waiting draft. Never loaded by the website or its public data feeds. */
    seoDraft: { type: mongoose.Schema.Types.Mixed, select: false },
    shopifyHandle: { type: String, default: "" },
    shopifyId: { type: String, default: "" },
  },
  { timestamps: true }
);

categorySchema.index({ createdAt: -1 });
categorySchema.index({ name: 1 });
categorySchema.index({ status: 1 });
categorySchema.index({ parentCategory: 1 });
categorySchema.index({ parents: 1, sortOrder: 1 });

export default mongoose.models.Category ||
  mongoose.model("Category", categorySchema);
