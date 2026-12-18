import mongoose from "mongoose";

const imageSchema = new mongoose.Schema(
  {
    url: { type: String, default: "" },
    publicId: { type: String, default: "" },
    originalSize: { type: Number },
    finalSize: { type: Number },
    isMain: { type: Boolean, default: false },
    /** Branded pending-photo placeholder — omit from Merchant + Product schema image. */
    isPlaceholder: { type: Boolean, default: false },
    alt: { type: String, default: "" },
    altText: { type: String, default: "" },
    /** Optional view for the alt text: front, side, installed, pack contents, detail… */
    label: { type: String, default: "", trim: true },
    imageName: { type: String, default: "" },
    width: { type: Number },
    height: { type: Number },
    focalPoint: {
      x: { type: Number },
      y: { type: Number },
    },
  },
  { _id: false }
);

const videoSchema = new mongoose.Schema(
  {
    url: { type: String, default: "" },
    originalUrl: { type: String, default: "" },
    publicId: { type: String, default: "" },
    thumbnail: { type: String, default: "" },
    format: { type: String, default: "webm" },
    duration: { type: Number, default: 0 },
    size: { type: Number, default: 0 },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    title: { type: String, default: "" },
    isPrimary: { type: Boolean, default: false },
  },
  { _id: false }
);

const variationSchema = new mongoose.Schema(
  {
    type: { type: String, default: "custom" },
    name: { type: String, default: "" },
    options: { type: Array, default: [] },
    additionalPrice: { type: Number, default: 0, alias: "extraPrice" },
    quantity: { type: Number, default: 0, alias: "stock" },
  },
  { _id: true }
);

const simpleVariationSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, default: "" },
    enabled: { type: Boolean, default: false },
    tags: [{ type: String, trim: true }],
  },
  { _id: true }
);

const combinationOptionSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, default: "" },
    value: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const variationCombinationSchema = new mongoose.Schema(
  {
    options: { type: [combinationOptionSchema], default: [] },
    priceDelta: { type: Number, default: 0 },
    weightDelta: { type: Number, default: 0 },
    price: { type: Number, default: 0 },
    compareAtPrice: { type: Number, default: 0 },
    weight: { type: Number, default: 0 },
    stock: { type: Number, default: 0 },
    sku: { type: String, default: "" },
    image: { type: String, default: "" },
  },
  { _id: true }
);

const addOnSchema = new mongoose.Schema(
  {
    name: { type: String, default: "", trim: true },
    price: { type: Number, default: 0 },
    required: { type: Boolean, default: false },
  },
  { _id: true }
);

const customSizingFieldSchema = new mongoose.Schema(
  {
    fieldName: { type: String, default: "", trim: true },
    label: { type: String, default: "", trim: true },
    placeholder: { type: String, default: "", trim: true },
    required: { type: Boolean, default: true },
    minValue: { type: Number },
    maxValue: { type: Number },
    helpText: { type: String, default: "", trim: true },
  },
  { _id: true }
);

const customSizingSchema = new mongoose.Schema(
  {
    enabled: { type: Boolean, default: false },
    title: { type: String, default: "Enter Your Measurements", trim: true },
    description: {
      type: String,
      default: "Enter your measurements for a perfect fit",
      trim: true,
    },
    unit: { type: String, enum: ["cm", "inches", "both"], default: "cm" },
    fields: { type: [customSizingFieldSchema], default: [] },
  },
  { _id: false }
);

/**
 * Legacy join rows — intended uniqueness after dedupe:
 * make + model + yearFrom + yearTo + generationId (see backfill-fitment-generationId.mjs).
 */
const compatibleCarSchema = new mongoose.Schema(
  {
    make: { type: String, required: true, trim: true },
    model: { type: String, required: true, trim: true },
    generation: { type: String, default: "", trim: true },
    /** Car Catalog nested model ObjectId — preferred generation key. */
    generationId: { type: mongoose.Schema.Types.ObjectId, default: null },
    generationLabel: { type: String, default: "", trim: true },
    yearFrom: { type: Number, default: null },
    yearTo: { type: Number, default: null },
  },
  { _id: true }
);

const vehicleFitmentRowSchema = new mongoose.Schema(
  {
    make: { type: String, default: "" },
    model: { type: String, default: "" },
    /** Car Catalog nested model ObjectId — preferred generation key. */
    generationId: { type: mongoose.Schema.Types.ObjectId, default: null },
    generationLabel: { type: String, default: "", trim: true },
    yearFrom: { type: Number, default: null },
    yearTo: { type: Number, default: null },
    bodyStyle: {
      type: String,
      enum: ["All", "Sedan", "SUV", "Hatchback", "Pickup", "Van", "Crossover"],
      default: "All",
    },
    notes: { type: String, default: "" },
  },
  { _id: true }
);

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    /** Store segment: "car" (default, includes legacy docs without the field) or "bike". */
    segment: { type: String, enum: ["car", "bike"], default: "car", index: true },
    slug: { type: String, required: true, unique: true, trim: true },
    /** Former URL handles after a rename (e.g. 8pcs → 4pcs). */
    previousSlugs: { type: [String], default: [] },
    articleNo: { type: String, default: "" },
    ean: { type: String, default: "" },
    partNumber: { type: String, default: "", trim: true },
    condition: {
      type: String,
      enum: ["new", "used", "refurbished"],
      default: "new",
    },
    categories: [{ type: mongoose.Schema.Types.ObjectId, ref: "Category" }],
    shortDescription: { type: String, default: "" },
    /** Customer-facing mounting notes (Task 4). Empty = hidden on PDP. */
    mounting: { type: String, default: "" },
    /** "What is in the box" — preferred over burying in long HTML. */
    whatsIncluded: { type: String, default: "" },
    packageIncludes: { type: String, default: "" },
    longDescription: { type: String, default: "" },
    pricing: {
      regularPrice: { type: Number, required: true },
      salePrice: { type: Number },
      costPerItem: { type: Number, default: 0, min: 0 },
      saleSchedule: {
        enabled: { type: Boolean, default: false },
        startDate: { type: Date },
        endDate: { type: Date },
      },
    },
    inventory: {
      quantity: { type: Number, default: 0 },
      weight: { type: Number },
      weightUnit: {
        type: String,
        enum: ["kg", "g", "lb", "oz"],
        default: "g",
      },
      trackInventory: { type: Boolean, default: true },
      /** When true (default), customers can still order if quantity is 0. */
      allowBackorder: { type: Boolean, default: false },
      lowStockThreshold: { type: Number, default: 5 },
      sku: { type: String, default: "" },
    },
    /**
     * When set, checkout and storefront stock follow this parent product's
     * inventory (car-specific listing → universal physical parent).
     * Alias docs keep inventory.quantity at 0 and must not hold a parallel pool.
     */
    inventorySourceProductId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      default: null,
      index: true,
    },
    /** Stable handoff/import key (e.g. crazzycars-r3:civic-x:front-red). */
    importKey: { type: String, default: "", trim: true, index: true },
    media: {
      images: { type: [imageSchema], default: [] },
      videos: { type: [videoSchema], default: [] },
      videoUrl: { type: String, default: "" },
      videoType: { type: String, enum: ["youtube", "mp4", ""], default: "" },
    },
    variations: { type: [variationSchema], default: [] },
    simpleVariations: { type: [simpleVariationSchema], default: [] },
    variationCombinations: { type: [variationCombinationSchema], default: [] },
    addOns: { type: [addOnSchema], default: [] },
    /**
     * Other catalog products shown as quick-add recommendations on the PDP
     * (cross-sell accessories). Order is display order. Not the same as addOns
     * (named extra fees on this line item).
     */
    recommendedProducts: [{ type: mongoose.Schema.Types.ObjectId, ref: "Product" }],
    /**
     * "See it on your car" pictures: this product shown fitted to specific cars.
     * vehicleSlug (optional) lets the storefront pre-select the shopper's saved car.
     */
    onCarPreviews: {
      type: [
        new mongoose.Schema(
          {
            car: { type: String, trim: true, default: "" },
            vehicleSlug: { type: String, trim: true, default: "" },
            image: { type: String, trim: true, default: "" },
            /** AI-made picture: storefront labels it "AI preview", not a real fitment photo. */
            aiGenerated: { type: Boolean, default: false },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    customSizing: { type: customSizingSchema, default: () => ({}) },
    features: [{ type: String, trim: true }],
    specifications: [
      {
        label: { type: String, default: "" },
        value: { type: String, default: "" },
      },
    ],
    seo: {
      metaTitle: { type: String, default: "" },
      metaDescription: { type: String, default: "" },
      metaKeywords: [{ type: String, trim: true }],
      /** When true, omit this SKU from /feed/products.xml (Merchant Center). */
      excludeFromMerchantFeed: { type: Boolean, default: false },
      /** When true, omit from sitemap-products.xml. */
      excludeFromSitemap: { type: Boolean, default: false },
      /** When true, omit from shop/category/home listing grids (PDP still resolves). */
      excludeFromListings: { type: Boolean, default: false },
      /** e.g. "noindex, follow" — storefront metadata robots. */
      robots: { type: String, default: "" },
      /** When true, Product JSON-LD omits image (placeholder / pending photo). */
      omitProductSchemaImage: { type: Boolean, default: false },
    },
    isUniversal: { type: Boolean, default: false, index: true },
    /** Vehicle ObjectIds (Shop by Car generations) — preferred over legacy string rows */
    compatibleVehicles: [{ type: mongoose.Schema.Types.ObjectId, ref: "Vehicle" }],
    compatibleCars: { type: [compatibleCarSchema], default: [] },
    /** Top-level SEO aliases (also mirrored under seo.*) */
    metaTitle: { type: String, default: "" },
    metaDescription: { type: String, default: "" },
    vehicleCompatibility: {
      fitmentType: {
        type: String,
        // Live DB also has legacy "vehicle-specific" and review flag "unverified".
        enum: ["universal", "specific", "semi-universal", "vehicle-specific", "unverified"],
        default: "universal",
      },
      universalNote: {
        type: String,
        default: "Fits all car makes and models",
      },
      vehicles: { type: [vehicleFitmentRowSchema], default: [] },
      categories: [{ type: String }],
    },
    status: {
      type: String,
      enum: ["active", "inactive", "draft"],
      default: "draft",
      index: true,
    },
    /**
     * Soft-delete SEO target when status becomes inactive (path starting with /).
     * Storefront permanentRedirects here instead of 404.
     */
    redirectTo: { type: String, default: "", trim: true },
    primaryCategorySlug: { type: String, default: "", trim: true, lowercase: true },
    primaryCarSlug: { type: String, default: "", trim: true, lowercase: true },
    /**
     * Security / data-quality hold. When true, storefront treats the SKU as
     * unpublished even if status slips to active.
     */
    securityHold: { type: Boolean, default: false, index: true },
    securityHoldReason: { type: String, default: "", trim: true },
    featured: { type: Boolean, default: false, index: true },
    /** Alias used by Shopify seed / homepage featured flags */
    isFeatured: { type: Boolean, default: false, index: true },
    /** Hot Deals section */
    isDeal: { type: Boolean, default: false, index: true },
    newArrival: { type: Boolean, default: false },
    /**
     * When false, Cash on Delivery is not offered (admin override).
     * Preferred field name; `codEnabled` kept as legacy alias (same meaning).
     */
    codEligible: { type: Boolean, default: true, index: true },
    /** @deprecated use codEligible — still read by productAllowsCod for older docs */
    codEnabled: { type: Boolean, default: true, index: true },
    /**
     * Bulky freight (splitters, skirts, spoilers, floor mats, body kits, etc.).
     * Any bulky line in the cart raises the shipping floor to bulkyFeePKR.
     */
    isBulky: { type: Boolean, default: false, index: true },
    /** Require customer to pay at least this % of the line total in advance (0 = none). */
    advancePercentRequired: { type: Number, default: 0, min: 0, max: 100 },
    productType: { type: String, default: "", trim: true },
    vendor: { type: String, default: "", trim: true },
    genuineBrand: { type: String, default: "", trim: true },
    /** Owner content (each shows on the product page only when filled). */
    installSteps: { type: [String], default: [] },
    inTheBox: { type: [String], default: [] },
    fitmentNotes: { type: String, default: "", trim: true },
    searchSynonyms: { type: [String], default: [] },
    collections: [{ type: String, trim: true }],
    tags: [{ type: String, trim: true }],
    rating: { type: Number, default: 0 },
    averageRating: { type: Number, default: 0 },
    ratingAverage: { type: Number, default: 0 },
    reviewCount: { type: Number, default: 0 },
    numReviews: { type: Number, default: 0 },
    totalReviews: { type: Number, default: 0 },
    restockRequested: { type: Boolean, default: false, index: true },
    /**
     * When true with a Fitting (or similar) variationCombinations matrix, stock is
     * a single shared parent pool — do not treat each combo.stock as a separate
     * sellable inventory. Checkout decrements inventory.quantity; PDP uses parent qty.
     */
    sharedFittingInventory: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Catalogue and Meta Pixel use articleNo as the canonical product identifier.
// A partial index (rather than sparse) excludes legacy/draft empty strings.
productSchema.index(
  { articleNo: 1 },
  {
    name: "articleNo_unique_nonempty",
    unique: true,
    partialFilterExpression: { articleNo: { $type: "string", $gt: "" } },
  }
);
productSchema.index({ status: 1, createdAt: -1 });
productSchema.index({ categories: 1, status: 1 });
productSchema.index({ featured: 1, status: 1 });
productSchema.index({ isFeatured: 1, status: 1 });
productSchema.index({ isDeal: 1, status: 1 });
productSchema.index({ newArrival: 1, status: 1 });
productSchema.index({ isUniversal: 1, status: 1 });
productSchema.index({ compatibleVehicles: 1, status: 1 });
productSchema.index({ "inventory.quantity": 1 });
productSchema.index({ createdAt: -1 });
productSchema.index({ "compatibleCars.make": 1, "compatibleCars.model": 1, status: 1 });
productSchema.index({ "vehicleCompatibility.fitmentType": 1, status: 1 });
productSchema.index({
  "vehicleCompatibility.vehicles.make": 1,
  "vehicleCompatibility.vehicles.model": 1,
  status: 1,
});
productSchema.index({ "compatibleCars.generationId": 1, status: 1 });
productSchema.index({ "vehicleCompatibility.vehicles.generationId": 1, status: 1 });
// Typeahead / storefront search — weights favor product name & SKU.
productSchema.index(
  {
    name: "text",
    articleNo: "text",
    tags: "text",
    slug: "text",
    "compatibleCars.make": "text",
    "compatibleCars.model": "text",
  },
  {
    name: "product_text_search",
    weights: {
      name: 10,
      articleNo: 8,
      tags: 6,
      slug: 4,
      "compatibleCars.make": 5,
      "compatibleCars.model": 7,
    },
    default_language: "english",
  }
);

export default mongoose.models.Product || mongoose.model("Product", productSchema);
