import { displayProductName } from "@/lib/displayProductName";
import { productAllowsCod } from "@/lib/codEligibility";
import { productIsBulkyForShipping } from "@/lib/bulkyShipping";
import { scrubPaymentClaims } from "@/lib/paymentCopy";
import { scrubStaleProductBoilerplate } from "@/lib/scrubPolicyConflictCopy";
import { effectiveUnitPrice, isSaleCurrentlyActive } from "@/lib/storePricing";
import { serializeStoreOption } from "@/lib/variationOptions";
import { combinationSignature } from "@/lib/variantMatrix";
import { sanitizeProductHtml, toPlainText } from "@/lib/sanitizeHtml";
import { demoteTitleHeading } from "@/lib/seo/headings";
import { absoluteMediaUrl } from "@/lib/mobile/absoluteMediaUrl";
import { cardImageUrl } from "@/lib/cloudinaryImage";
import { customerFacingAlt } from "@/lib/customerFacingAlt";
import {
  sharedAllowsBackorder,
  sharedStockQuantity,
  sharedTracksInventory,
} from "@/lib/sharedInventory";

/** List/card payloads must never expose multi-MB PNG/JPEG masters. */
function toCardMediaUrl(url) {
  const abs = absoluteMediaUrl(url);
  if (!abs) return null;
  return cardImageUrl(abs, 400) || abs;
}

/** Internal ops labels that must not appear on the public PDP. */
const INTERNAL_NOTE_LABEL_RE =
  /^(hub|price\s*status|market\s*reference|internal|ops|cost\s*note|supplier|wholesale|margin|sku\s*note|listing\s*code|physical\s*stock\s*sku|physical\s*stock\s*source|fitment\s*note)\b/i;
const INTERNAL_SPEC_VALUE_RE =
  /confirm dimensions and mounting suitability|from physical parent listing|physical stock source|universal accessory shown in a fitment visualisation/i;

function isInternalNoteLabel(label) {
  return INTERNAL_NOTE_LABEL_RE.test(String(label || "").trim());
}

function filterPublicSpecRows(rows) {
  return (Array.isArray(rows) ? rows : [])
    .map((s) => ({
      ...s,
      label: String(s?.label || "").trim(),
      value: String(s?.value ?? "")
        .replace(/\s*\(from physical parent listing\)\s*/gi, "")
        .trim(),
    }))
    .filter(
      (s) =>
        s.label &&
        s.value &&
        !isInternalNoteLabel(s.label) &&
        !INTERNAL_SPEC_VALUE_RE.test(s.value)
    );
}

function filterPublicFeatureList(features) {
  return (Array.isArray(features) ? features : [])
    .map((f) => {
      if (typeof f === "string") return scrubStaleProductBoilerplate(f).trim();
      const text = scrubStaleProductBoilerplate(
        String(f?.label || f?.text || f?.name || "")
      ).trim();
      if (!text) return "";
      if (typeof f === "object" && f) return { ...f, label: text, text, name: text };
      return text;
    })
    .filter((f) => {
      const text = typeof f === "string" ? f : f?.label || f?.text || f?.name || "";
      return text && !isInternalNoteLabel(text) && !INTERNAL_SPEC_VALUE_RE.test(text);
    });
}

function scrubFitmentNotes(notes) {
  const s = String(notes || "").trim();
  if (!s || isInternalNoteLabel(s)) return "";
  if (/^(hub|price\s*status|market\s*reference)\b/i.test(s)) return "";
  return scrubStaleProductBoilerplate(s);
}

/** Strip R3 staff fitment boilerplate from vehicleCompatibility.universalNote (B8). */
function scrubUniversalNote(note) {
  const s = String(note || "").trim();
  if (!s) return "";
  return scrubStaleProductBoilerplate(s).trim();
}

function productDocId(p) {
  if (p?._id != null) return String(p._id);
  if (p?.id != null) return String(p.id);
  return "";
}

/** Truncated typo on Corolla AC panel ranking page — keep RSC/HTML free of "Butto". */
function fixTruncatedButto(value) {
  return String(value ?? "").replace(/\bButto\b/g, "Button");
}

function scrubProductHtml(value, allowsCod) {
  return scrubPaymentClaims(scrubStaleProductBoilerplate(fixTruncatedButto(value || "")), allowsCod);
}

/** Position fallbacks — never use bare "detail" / "front" / "illustrative" (SEO B6). */
const DEFAULT_IMAGE_VIEWS = [
  "main product view",
  "side angle",
  "fitted on car",
  "pack contents",
  "close-up",
];
const FORBIDDEN_ALT_TOKENS = /\b(detail|front|illustrative)\b/gi;
const altKey = (t) => displayProductName(t).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function sanitizeAltView(view) {
  const raw = String(view || "").trim();
  if (!raw) return "product view";
  const cleaned = raw.replace(FORBIDDEN_ALT_TOKENS, "").replace(/\s+/g, " ").trim();
  if (!cleaned || /^(–|-|—)$/.test(cleaned)) return "product view";
  return cleaned;
}

/**
 * Image alt = "{display name} – {view}". View comes from the image's admin label, else
 * safe position fallbacks. A custom alt written in admin is kept (minus forbidden tokens).
 */
function mapImagesWithSafeAlt(images, productName = "") {
  const base = displayProductName(productName);
  return (images || []).map((i, idx) => {
    const isMain = !!i?.isMain;
    const storedRaw = customerFacingAlt(String(i?.altText || "").trim(), base, isMain);
    let stored = displayProductName(storedRaw);
    if (stored) stored = stored.replace(FORBIDDEN_ALT_TOKENS, "").replace(/\s+/g, " ").trim();
    const isBareName = !stored || (base && altKey(stored) === altKey(productName));
    const view = sanitizeAltView(
      String(i?.label || "").trim() || DEFAULT_IMAGE_VIEWS[idx] || "product view"
    );
    return {
      url: absoluteMediaUrl(i?.url),
      isMain,
      altText: isBareName && base ? `${base} – ${view}` : stored || `${base} – ${view}`,
    };
  });
}

function getStock(product) {
  return sharedStockQuantity(product);
}

function isInStock(product) {
  if (!sharedTracksInventory(product)) {
    return true;
  }
  // Opt-in only — must match checkout allowsBackorder() or customers buy then fail at place-order.
  if (sharedAllowsBackorder(product)) {
    return true;
  }
  return getStock(product) > 0;
}

export function productRequiresOptions(p) {
  const hasAxes = (p?.simpleVariations || []).some(
    (v) => v?.enabled && Array.isArray(v.tags) && v.tags.length > 0
  );
  const hasCombos = Array.isArray(p?.variationCombinations) && p.variationCombinations.length > 0;
  const hasLegacy =
    Array.isArray(p?.variations) &&
    p.variations.some((v) => Array.isArray(v?.options) && v.options.length > 0);
  const hasMatrix =
    Array.isArray(p?.variationTypes) &&
    p.variationTypes.length > 0 &&
    Array.isArray(p?.variants) &&
    p.variants.length > 0;
  return (hasAxes && hasCombos) || hasLegacy || hasMatrix;
}

function mainImage(product) {
  const imgs = product?.media?.images || [];
  const main = imgs.find((i) => i.isMain) || imgs[0];
  return main?.url || "";
}

function serializeMediaVideos(videos) {
  if (!Array.isArray(videos)) return [];
  return videos
    .map((video) => ({
      url: absoluteMediaUrl(video?.url),
      originalUrl: absoluteMediaUrl(video?.originalUrl) || String(video?.originalUrl || "").trim(),
      publicId: String(video?.publicId || "").trim(),
      thumbnail: absoluteMediaUrl(video?.thumbnail),
      format: String(video?.format || "webm").trim() || "webm",
      duration: Math.max(0, Number(video?.duration) || 0),
      size: Math.max(0, Number(video?.size) || 0),
      width: Math.max(0, Number(video?.width) || 0),
      height: Math.max(0, Number(video?.height) || 0),
      title: String(video?.title || "").trim(),
      isPrimary: Boolean(video?.isPrimary),
    }))
    .filter((video) => video.url);
}

export function serializeStoreProductSummary(p, opts = {}) {
  const leanCard = opts.leanCard === true;
  // Summaries feed product cards — rewrite to -400.webp unless caller opts out.
  const useCardImages = opts.cardImages !== false;
  const toUrl = useCardImages ? toCardMediaUrl : (u) => absoluteMediaUrl(u) || null;
  const regularPrice = Number(p.pricing?.regularPrice) || 0;
  const salePrice = Number(p.pricing?.salePrice) || 0;
  const schedule = leanCard ? null : p.pricing?.saleSchedule || null;
  const isOnSale =
    salePrice > 0 && salePrice < regularPrice && isSaleCurrentlyActive(p.pricing, new Date(), p);
  const price = isOnSale ? salePrice : effectiveUnitPrice(p) || regularPrice;
  const stock = getStock(p);
  const inStock = isInStock(p);
  const rawImgs = Array.isArray(p?.media?.images) ? p.media.images : [];
  // Cap gallery in list payloads (was: full gallery → 30+ master URLs per product).
  const maxImages = Number.isFinite(Number(opts.maxImages))
    ? Math.max(1, Number(opts.maxImages))
    : leanCard
      ? 1
      : 2;
  const mainFirst = [
    rawImgs.find((i) => i?.isMain),
    ...rawImgs.filter((i) => !i?.isMain),
  ].filter(Boolean);
  const mediaImages = mainFirst.slice(0, maxImages || 2);
  const summaryImage =
    toUrl(
      mediaImages.find((i) => i?.isMain)?.url ||
        mediaImages[0]?.url ||
        rawImgs.find((i) => i?.isMain)?.url ||
        rawImgs[0]?.url ||
        ""
    ) || null;
  const summaryImages = leanCard
    ? summaryImage
      ? [summaryImage]
      : []
    : mediaImages.map((i) => toUrl(i?.url)).filter(Boolean);
  const sku = p.articleNo || p.inventory?.sku || "";
  const mappedMedia = mapImagesWithSafeAlt(mediaImages, p.name).map((img) => ({
    ...img,
    url: useCardImages ? toCardMediaUrl(img.url) || img.url : img.url,
  }));
  const base = {
    id: productDocId(p),
    name: displayProductName(p.name),
    slug: p.slug,
    image: summaryImage,
    images: summaryImages,
    media: {
      images: mappedMedia,
    },
    price,
    regularPrice,
    // Only a running sale: cards print this, and body kits are charged the full price.
    salePrice: isOnSale ? salePrice : 0,
    compareAt: regularPrice || price,
    isOnSale,
    featured: !!p.featured,
    newArrival: !!p.newArrival,
    sku,
    codEnabled: productAllowsCod(p),
    isBulky: productIsBulkyForShipping(p),
    createdAt: p.createdAt || null,
    categories: Array.isArray(p.categories)
      ? p.categories
          .map((c) =>
            typeof c === "object" && c
              ? { id: c._id?.toString?.() || c.id, name: c.name, slug: c.slug }
              : null
          )
          .filter((c) => c?.name)
      : [],
    inStock,
    stock,
    quantity: stock,
    inventory: {
      // Follow shared parent stock for car-specific alias listings.
      quantity: stock,
      trackInventory: sharedTracksInventory(p),
      allowBackorder: sharedAllowsBackorder(p),
      sku,
    },
    requiresOptions: productRequiresOptions(p),
    advancePercentRequired: Math.min(100, Math.max(0, Number(p.advancePercentRequired) || 0)),
    // Public cards: hide stars until genuine aggregates are recomputed (seed hygiene).
    rating: 0,
    reviewCount: 0,
  };
  if (leanCard) return base;
  return {
    ...base,
    articleNo: sku,
    shortDescription: scrubPaymentClaims(
      fixTruncatedButto(toPlainText(p.shortDescription || "")),
      productAllowsCod(p)
    ),
    saleSchedule: schedule,
    brand: p.brand || "CrazzyCars.pk",
    gtin: p.gtin || p.ean || "",
    mpn: p.mpn || p.partNumber || "",
    tags: Array.isArray(p.tags) ? p.tags : [],
    quantityAvailable: stock,
    averageRating: 0,
    ratingAverage: 0,
    totalReviews: 0,
    numReviews: 0,
  };
}

/** Active catalog products for PDP quick-add. Empty when nothing was linked. */
export function serializeRecommendedProducts(docs, { excludeId = "" } = {}) {
  const skip = String(excludeId || "");
  return (Array.isArray(docs) ? docs : [])
    .filter((row) => row && typeof row === "object" && row.slug)
    .filter((row) => String(row.status || "active").toLowerCase() === "active")
    .filter((row) => !skip || productDocId(row) !== skip)
    .slice(0, 6)
    .map((row) => serializeStoreProductSummary(row, { leanCard: true, maxImages: 1 }));
}

function serializeVariantForStore(v) {
  if (!v) return null;
  const comb = Array.isArray(v.combination) ? v.combination.map((x) => String(x ?? "").trim()) : [];
  if (!comb.length) return null;
  return {
    id: v._id != null ? String(v._id) : combinationSignature(comb),
    combination: comb,
    price: Math.max(0, Number(v.price) || 0),
    compareAtPrice: Math.max(0, Number(v.compareAtPrice) || 0),
    weight: Math.max(0, Number(v.weight) || 0),
    weightUnit: v.weightUnit || "kg",
    additionalShippingWeight: Math.max(0, Number(v.additionalShippingWeight) || 0),
    shippingPriceSurcharge: Math.max(0, Number(v.shippingPriceSurcharge) || 0),
    stock: Math.max(0, Number(v.stock) || 0),
    sku: v.sku || "",
    trackStock: v.trackStock !== false,
    isAvailable: v.isAvailable !== false,
    image: v.image?.url
      ? { url: absoluteMediaUrl(v.image.url), publicId: v.image.publicId || "" }
      : null,
  };
}

export function serializeStoreProductDetail(p) {
  const regularPrice = Number(p.pricing?.regularPrice) || 0;
  const salePrice = Number(p.pricing?.salePrice) || 0;
  const schedule = p.pricing?.saleSchedule || null;
  const isOnSale =
    salePrice > 0 && salePrice < regularPrice && isSaleCurrentlyActive(p.pricing, new Date(), p);
  const price = isOnSale ? salePrice : effectiveUnitPrice(p) || regularPrice;
  const variationTypes = (p.variationTypes || [])
    .map((t, idx) => ({
      id: t._id != null ? String(t._id) : `vt-${idx}`,
      name: t.name || "",
      type: t.type || "custom",
      position: Number(t.position) || idx + 1,
    }))
    .sort((a, b) => a.position - b.position);
  const serializedVariants = (p.variants || []).map(serializeVariantForStore).filter(Boolean);
  const usesVariantMatrix = variationTypes.length > 0 && serializedVariants.length > 0;
  const stock = getStock(p);
  const inStock = isInStock(p);

  return {
    id: productDocId(p),
    name: displayProductName(p.name),
    slug: p.slug,
    primaryCarSlug: String(p.primaryCarSlug || "").trim().toLowerCase(),
    mounting: String(p.mounting || "").trim(),
    whatsIncluded: String(p.whatsIncluded || p.packageIncludes || "").trim(),
    packageIncludes: String(p.packageIncludes || p.whatsIncluded || "").trim(),
    articleNo: p.articleNo || "",
    ean: p.ean || "",
    partNumber: p.partNumber || "",
    condition: p.condition || "new",
    vendor: p.vendor || "",
    shortDescription: scrubProductHtml(toPlainText(p.shortDescription || ""), productAllowsCod(p)),
    longDescription: demoteTitleHeading(sanitizeProductHtml(scrubProductHtml(p.longDescription || "", productAllowsCod(p))), p.name, displayProductName(p.name)),
    descriptionHtml: demoteTitleHeading(
      sanitizeProductHtml(scrubProductHtml(p.longDescription || p.descriptionHtml || "", productAllowsCod(p))),
      p.name,
      displayProductName(p.name)
    ),
    price,
    regularPrice,
    salePrice: isOnSale ? salePrice : 0,
    compareAt: regularPrice || price,
    saleSchedule: schedule,
    isOnSale,
    images: mapImagesWithSafeAlt(p.media?.images, p.name),
    onCarPreviews: (Array.isArray(p.onCarPreviews) ? p.onCarPreviews : [])
      .filter((r) => r?.car && r?.image)
      .map((r) => ({
        car: String(r.car),
        vehicleSlug: String(r.vehicleSlug || ""),
        image: String(r.image),
        aiGenerated: r.aiGenerated === true,
      })),
    media: {
      images: mapImagesWithSafeAlt(p.media?.images, p.name),
      videos: serializeMediaVideos(p.media?.videos),
    },
    videos: serializeMediaVideos(p.media?.videos),
    videoUrl: absoluteMediaUrl(p.media?.videoUrl),
    videoType: p.media?.videoType || "",
    usesVariantMatrix,
    variationTypes,
    variationOptions: (p.variationOptions || []).map((o, idx) => ({
      id: o._id != null ? String(o._id) : `vo-${idx}`,
      typeName: o.typeName || "",
      value: o.value || "",
      position: Number(o.position) || idx + 1,
    })),
    variants: serializedVariants,
    simpleVariations: Array.isArray(p.simpleVariations) ? p.simpleVariations : [],
    variationCombinations: Array.isArray(p.variationCombinations)
      ? p.variationCombinations.map((c) => ({
          _id: c._id != null ? String(c._id) : undefined,
          options: Array.isArray(c.options)
            ? c.options.map((o) => ({
                name: String(o?.name || "").trim(),
                value: String(o?.value || "").trim(),
              }))
            : [],
          price: Math.max(0, Number(c.price) || 0),
          compareAtPrice: Math.max(0, Number(c.compareAtPrice) || 0),
          priceDelta: Number(c.priceDelta) || 0,
          weight: Math.max(0, Number(c.weight) || 0),
          weightDelta: Number(c.weightDelta) || 0,
          stock: Math.max(0, Number(c.stock) || 0),
          sku: c.sku || "",
          image: absoluteMediaUrl(
            typeof c.image === "string" ? c.image : c.image?.url ? String(c.image.url) : ""
          ),
        }))
      : [],
    variations: (p.variations || []).map((v, idx) => ({
      id: v._id != null ? String(v._id) : `var-${idx}`,
      type: v.type,
      name: v.name || v.type,
      options: (v.options || []).map((o) => serializeStoreOption(o)).filter(Boolean),
      extraPrice: Number(v.additionalPrice ?? v.extraPrice) || 0,
    })),
    categories: Array.isArray(p.categories)
      ? p.categories.map((c) => (typeof c === "object" && c?.slug ? { id: c._id?.toString(), name: c.name, slug: c.slug } : null)).filter(Boolean)
      : [],
    inStock,
    quantityAvailable: stock,
    stock,
    trackInventory: sharedTracksInventory(p),
    allowBackorder: sharedAllowsBackorder(p),
    inventory: {
      quantity: stock,
      trackInventory: sharedTracksInventory(p),
      allowBackorder: sharedAllowsBackorder(p),
      sku: p.articleNo || p.inventory?.sku || "",
      weight: Number(p.inventory?.weight) || 0,
      weightUnit: p.inventory?.weightUnit || "g",
    },
    shippingBaseWeight: Number(p.inventory?.weight) || 0,
    shippingBaseWeightUnit: p.inventory?.weightUnit || "kg",
    seo: p.seo
      ? {
          ...p.seo,
          metaTitle: fixTruncatedButto(p.seo.metaTitle || ""),
          metaDescription: scrubPaymentClaims(
            fixTruncatedButto(p.seo.metaDescription || ""),
            productAllowsCod(p)
          ),
        }
      : {},
    metaTitle: fixTruncatedButto(p.metaTitle || p.seo?.metaTitle || ""),
    metaDescription: scrubPaymentClaims(
      fixTruncatedButto(p.metaDescription || p.seo?.metaDescription || ""),
      productAllowsCod(p)
    ),
    // PDP stars come from /api/reviews (genuine only); do not trust seed-polluted aggregates.
    averageRating: 0,
    reviewCount: 0,
    features: filterPublicFeatureList(p.features).map((f) =>
      typeof f === "string"
        ? scrubPaymentClaims(f, productAllowsCod(p))
        : {
            ...f,
            label: f?.label != null ? scrubPaymentClaims(String(f.label), productAllowsCod(p)) : f?.label,
            text: f?.text != null ? scrubPaymentClaims(String(f.text), productAllowsCod(p)) : f?.text,
            name: f?.name != null ? scrubPaymentClaims(String(f.name), productAllowsCod(p)) : f?.name,
          }
    ),
    specifications: filterPublicSpecRows(p.specifications),
    codEnabled: productAllowsCod(p),
    isBulky: productIsBulkyForShipping(p),
    advancePercentRequired: Math.min(100, Math.max(0, Number(p.advancePercentRequired) || 0)),
    addOns: Array.isArray(p.addOns)
      ? p.addOns.map((a) => ({
          name: a?.name || "",
          price: Number(a?.price) || 0,
          required: Boolean(a?.required),
        }))
      : [],
    recommendedProducts: serializeRecommendedProducts(p.recommendedProducts, {
      excludeId: productDocId(p),
    }),
    customSizing: {
      enabled: Boolean(p.customSizing?.enabled),
      title: p.customSizing?.title || "Enter Your Measurements",
      description: p.customSizing?.description || "Enter your measurements for a perfect fit",
      unit: ["cm", "inches", "both"].includes(p.customSizing?.unit) ? p.customSizing.unit : "cm",
      fields: Array.isArray(p.customSizing?.fields)
        ? p.customSizing.fields
            .map((f) => ({
              fieldName: f.fieldName || "",
              label: f.label || "",
              placeholder: f.placeholder || "",
              required: f.required !== false,
              minValue: f.minValue ?? null,
              maxValue: f.maxValue ?? null,
              helpText: f.helpText || "",
            }))
            .filter((f) => f.fieldName && f.label)
        : [],
    },
    isUniversal: Boolean(p.isUniversal),
    sharedFittingInventory: p.sharedFittingInventory === true,
    compatibleCars: Array.isArray(p.compatibleCars)
      ? p.compatibleCars.map((c) => ({
          make: c?.make || "",
          model: c?.model || "",
          generation: c?.generation || "",
          generationId: c?.generationId != null ? String(c.generationId) : null,
          generationLabel: c?.generationLabel || "",
          yearFrom: c?.yearFrom ?? null,
          yearTo: c?.yearTo ?? null,
        }))
      : [],
    vehicleCompatibility: p.vehicleCompatibility
      ? {
          fitmentType: p.vehicleCompatibility.fitmentType || "universal",
          universalNote: scrubUniversalNote(p.vehicleCompatibility.universalNote),
          categories: Array.isArray(p.vehicleCompatibility.categories)
            ? p.vehicleCompatibility.categories.map((c) => String(c || "")).filter(Boolean)
            : [],
          vehicles: Array.isArray(p.vehicleCompatibility.vehicles)
            ? p.vehicleCompatibility.vehicles.map((v) => ({
                make: v?.make || "",
                model: v?.model || "",
                generationId: v?.generationId != null ? String(v.generationId) : null,
                generationLabel: v?.generationLabel || "",
                yearFrom: v?.yearFrom ?? null,
                yearTo: v?.yearTo ?? null,
                bodyStyle: v?.bodyStyle || "All",
                notes: scrubFitmentNotes(v?.notes),
              }))
            : [],
        }
      : null,
  };
}
