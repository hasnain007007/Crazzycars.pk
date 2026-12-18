import mongoose from "mongoose";

const BlogPostSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, unique: true },
    excerpt: { type: String, default: "" },
    content: { type: String, default: "" },
    featuredImage: {
      url: { type: String, default: "" },
      publicId: { type: String, default: "" },
      altText: { type: String, default: "" },
    },
    author: {
      name: { type: String, default: "" },
      avatar: { type: String, default: "" },
      bio: { type: String, default: "" },
    },
    categories: [{ type: String }],
    tags: [{ type: String }],
    status: {
      type: String,
      enum: ["published", "draft", "scheduled"],
      default: "draft",
    },
    publishedAt: { type: Date },
    scheduledAt: { type: Date },
    views: { type: Number, default: 0 },
    /**
     * Last time title/body/featured image changed.
     * View counters must not bump this (see recordBlogPostPageView timestamps:false).
     */
    contentUpdatedAt: { type: Date, default: null },
    readTime: { type: Number, default: 0 },
    readTimeManual: { type: Boolean, default: false },
    seo: {
      metaTitle: { type: String, default: "" },
      metaDescription: { type: String, default: "" },
      metaKeywords: [{ type: String }],
    },
    /** Optional FAQPage JSON-LD source (also mirrored as HTML in content). */
    faq: {
      type: [
        {
          question: { type: String, default: "", trim: true },
          answer: { type: String, default: "", trim: true },
        },
      ],
      default: [],
    },
    /** Round 2 SEO content (each shows on the post only when filled). */
    quickAnswer: { type: String, default: "" },
    comparisonTable: {
      caption: { type: String, default: "" },
      columns: { type: [String], default: [] },
      rows: { type: [[String]], default: [] },
    },
    relatedCars: { type: [String], default: [] },
    relatedCategories: { type: [String], default: [] },
    /** A waiting update for a published post (owner loads it into the editor to publish). */
    draftRevision: {
      content: { type: String, default: "" },
      excerpt: { type: String, default: "" },
      quickAnswer: { type: String, default: "" },
      faq: { type: [{ question: String, answer: String }], default: [] },
      comparisonTable: {
        caption: { type: String, default: "" },
        columns: { type: [String], default: [] },
        rows: { type: [[String]], default: [] },
      },
      seo: { metaTitle: { type: String, default: "" }, metaDescription: { type: String, default: "" } },
      note: { type: String, default: "" },
      savedAt: { type: Date, default: null },
    },
    allowComments: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },
    relatedProducts: [{ type: mongoose.Schema.Types.ObjectId, ref: "Product" }],
  },
  { timestamps: true }
);

if (mongoose.models.BlogPost) {
  delete mongoose.models.BlogPost;
}

export default mongoose.model("BlogPost", BlogPostSchema);
