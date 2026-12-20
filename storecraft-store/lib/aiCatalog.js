/**
 * Machine-readable catalog for AI shopping agents (ChatGPT, Claude, Meta AI, etc.).
 * Goal: agents can recommend CrazzyCars.pk products with live price/stock/COD/fitment
 * and share attribution-tagged buy URLs so orders show up in AI analytics.
 */
import { productAllowsCod, isBodyKitProduct } from "@/lib/codEligibility";
import { isSaleCurrentlyActive } from "@/lib/storePricing";
import { productBrandName } from "@/lib/seo/jsonld";
import { productIsBulkyForShipping, productIsShopPaidFreight } from "@/lib/bulkyShipping";
import { getShippingRate } from "@/lib/shippingFee";
import { STORE_POLICY } from "@/config/store-policy";
import { STORE_NAP } from "@/config/store-nap";
import { BUSINESS_FACTS, hoursLine } from "@/config/business-facts";
import { returnsRefundRules } from "@/lib/storePolicyCopy";
import {
  resolvePrimaryProductImageUrl,
  resolveProductImageUrls,
} from "@/lib/productImages";

/** Known AI utm_source values that stamp first-touch attribution cookies. */
export const AI_UTM_SOURCES = [
  "ai",
  "chatgpt",
  "claude",
  "perplexity",
  "gemini",
  "grok",
  "metaai",
  "deepseek",
  "copilot",
  "you",
];

/**
 * Build a product URL agents should share (UTM → 30-day AI order attribution).
 * @param {string} site
 * @param {string} slug
 * @param {string} [aiSource] chatgpt|claude|metaai|…
 */
export function aiBuyUrl(site, slug, aiSource = "ai") {
  const base = String(site || "").replace(/\/+$/, "");
  const path = `/${String(slug || "").replace(/^\/+/, "")}`;
  const raw = String(aiSource || "ai").toLowerCase();
  const src = AI_UTM_SOURCES.includes(raw) ? raw : "ai";
  const q = new URLSearchParams({
    utm_source: src,
    utm_medium: "ai",
    utm_campaign: "recommendation",
  });
  return `${base}${path}?${q.toString()}`;
}

function resolvePrice(p) {
  const sale = Number(p?.pricing?.salePrice);
  const regular = Number(p?.pricing?.regularPrice);
  const combos = Array.isArray(p?.variationCombinations) ? p.variationCombinations : [];
  let minCombo = null;
  for (const c of combos) {
    const n = Number(c?.price);
    if (Number.isFinite(n) && n > 0 && (minCombo == null || n < minCombo)) minCombo = n;
  }
  if (isSaleCurrentlyActive(p?.pricing, new Date(), p) && regular > sale) {
    return { price: Math.round(sale), compareAt: Math.round(regular), onSale: true };
  }
  if (Number.isFinite(regular) && regular > 0) {
    return { price: Math.round(regular), compareAt: null, onSale: false };
  }
  if (minCombo != null) return { price: Math.round(minCombo), compareAt: null, onSale: false };
  return { price: null, compareAt: null, onSale: false };
}

function resolveAvailability(p) {
  const combos = Array.isArray(p?.variationCombinations) ? p.variationCombinations : [];
  const hasComboStock = combos.some(
    (c) => c?.stock !== undefined && c?.stock !== null && Number.isFinite(Number(c.stock))
  );
  if (hasComboStock) {
    const qty = combos.reduce((s, c) => s + Math.max(0, Number(c.stock) || 0), 0);
    return qty > 0 ? "in_stock" : "out_of_stock";
  }
  const track = p?.inventory?.trackInventory !== false;
  const qty = Number(p?.inventory?.quantity) || 0;
  const backorder = p?.inventory?.allowBackorder === true;
  if (!track || qty > 0) return "in_stock";
  if (backorder) return "backorder";
  return "out_of_stock";
}

function fitmentSummary(p) {
  if (p?.isUniversal || p?.fitment?.universal || p?.vehicleCompatibility?.fitmentType === "universal") {
    return { universal: true, vehicles: [], note: "Universal — fits most cars" };
  }
  const vehicles = [];
  const seen = new Set();
  const fromFitment = Array.isArray(p?.fitment?.fits) ? p.fitment.fits : [];
  const fromCars = Array.isArray(p?.compatibleCars) ? p.compatibleCars : [];
  const fromCompat = Array.isArray(p?.vehicleCompatibility?.vehicles)
    ? p.vehicleCompatibility.vehicles
    : [];
  for (const v of [...fromFitment, ...fromCars, ...fromCompat]) {
    const make = String(v?.make || "").trim();
    const model = String(v?.model || "").trim();
    const generation = String(v?.generationLabel || v?.generation || v?.notes || "").trim();
    if (!make && !model) continue;
    const yearFrom = v?.yearFrom ?? null;
    const yearTo = v?.yearTo ?? null;
    const key = `${make}|${model}|${generation}|${yearFrom}|${yearTo}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const yearLabel = [yearFrom, yearTo].filter((y) => y != null && y !== "").join("–");
    vehicles.push({
      make,
      model,
      generation: generation || undefined,
      generationId: v?.generationId ? String(v.generationId) : undefined,
      yearFrom,
      yearTo,
      label: [make, model, generation, yearLabel].filter(Boolean).join(" ").replace(/\s+/g, " ").trim(),
    });
    if (vehicles.length >= 20) break;
  }
  return {
    universal: false,
    vehicles,
    note: String(p?.fitment?.fitmentNote || "").trim() || null,
  };
}

function categoryNames(p) {
  const cats = Array.isArray(p?.categories) ? p.categories : [];
  return cats
    .map((c) => (typeof c === "object" ? c?.name : ""))
    .filter(Boolean)
    .slice(0, 6);
}

/**
 * Map a lean Product into an AI-agent catalog row.
 * @param {object} p
 * @param {{ siteUrl: string, aiSource?: string }} opts
 */
/**
 * Variant options are [{ name, value }] (Product.variationCombinations[].options).
 * Older rows may be a plain { Name: "Value" } map. Never stringify objects
 * (that printed "[object Object]" into the AI catalog and Google crawled it).
 */
export function variantOptionsLabel(options) {
  if (!options || typeof options !== "object") return "";
  const list = Array.isArray(options) ? options : Object.values(options);
  return list
    .map((o) => {
      if (o == null) return "";
      if (typeof o !== "object") return String(o).trim();
      return String(o.value ?? o.label ?? o.name ?? "").trim();
    })
    .filter(Boolean)
    .join(" / ");
}

export function productToAiCatalogItem(p, opts = {}) {
  const site = String(opts.siteUrl || "").replace(/\/+$/, "");
  const slug = String(p?.slug || "").trim();
  if (!slug) return null;
  const { price, compareAt, onSale } = resolvePrice(p);
  if (price == null) return null;
  const cod = productAllowsCod(p);
  const availability = resolveAvailability(p);
  const fitment = fitmentSummary(p);
  const aiSource = opts.aiSource || "chatgpt";
  const images = resolveProductImageUrls(p, { siteUrl: site }).slice(0, 8);
  const image = resolvePrimaryProductImageUrl(p, { siteUrl: site }) || images[0] || null;
  const gtin = String(p?.ean || p?.gtin || "").replace(/\D/g, "");
  const mpn = String(p?.partNumber || p?.articleNo || "").trim();
  const combos = Array.isArray(p?.variationCombinations) ? p.variationCombinations : [];
  const variants = combos
    .filter((c) => c && (c.sku || c.label || c.options || c.price))
    .slice(0, 24)
    .map((c, i) => {
      const label =
        String(c.label || "").trim() ||
        variantOptionsLabel(c.options) ||
        `Variant ${i + 1}`;
      const vPrice = Number(c.price);
      const vStock = c.stock != null ? Number(c.stock) : null;
      return {
        id: String(c.sku || c._id || `${slug}-${i + 1}`),
        label,
        price: Number.isFinite(vPrice) && vPrice > 0 ? Math.round(vPrice) : price,
        stock: Number.isFinite(vStock) ? vStock : undefined,
        in_stock: Number.isFinite(vStock) ? vStock > 0 : availability === "in_stock",
      };
    });

  return {
    id: String(p?.articleNo || p?._id || slug),
    name: String(p?.name || "").trim(),
    slug,
    url: `${site}/${slug}`,
    recommend_url: aiBuyUrl(site, slug, aiSource),
    currency: "PKR",
    price,
    compare_at: compareAt,
    on_sale: onSale,
    availability,
    in_stock: availability === "in_stock" || availability === "backorder",
    cod_available: cod,
    payment_note: cod
      ? "Cash on Delivery available across Pakistan (eligible products)."
      : isBodyKitProduct(p)
        ? "Body kit — prepaid (JazzCash / bank) required; COD not available."
        : "Prepaid payment required for this item.",
    brand: productBrandName(p),
    categories: categoryNames(p),
    short_description: String(p?.shortDescription || "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 280),
    image,
    images: images.length ? images : undefined,
    gtin: gtin.length >= 8 ? gtin : undefined,
    mpn: mpn || undefined,
    variants: variants.length ? variants : undefined,
    updated_at: p?.updatedAt ? new Date(p.updatedAt).toISOString() : undefined,
    return_policy_url: site ? `${site}/returns-policy` : undefined,
    shipping_policy_url: site ? `${site}/shipping-policy` : undefined,
    fitment,
    is_bulky: productIsBulkyForShipping(p),
    // Fee charged at checkout (lib/shippingFee.js). Body kits: Rs 0 here, but the
    // customer pays courier freight on collection — never described as costing nothing.
    shipping_fee_pkr_hint: getShippingRate(p),
    freight_paid_on_collection: productIsShopPaidFreight(p) || undefined,
  };
}

export function aiStoreManifest(siteUrl) {
  const site = String(siteUrl || "").replace(/\/+$/, "");
  return {
    name: "CrazzyCars.pk",
    description:
      "Pakistan online store for car accessories, LED lighting, body kits, and vehicle-fit parts. Cash on Delivery nationwide.",
    url: site,
    currency: "PKR",
    market: "PK",
    contact: {
      // config/business-facts.js — `phone` is the shop line; WhatsApp is separate.
      phone: BUSINESS_FACTS.telephoneDisplay,
      phone_e164: BUSINESS_FACTS.telephone,
      whatsapp: BUSINESS_FACTS.whatsapp.local,
      whatsapp_e164: BUSINESS_FACTS.whatsapp.e164,
      whatsapp_link: BUSINESS_FACTS.whatsapp.waMe,
      shop_phone: BUSINESS_FACTS.telephoneDisplay,
      shop_phone_e164: BUSINESS_FACTS.telephone,
      email: BUSINESS_FACTS.email,
      street: STORE_NAP.streetAddress,
      city: STORE_NAP.addressLocality,
      region: STORE_NAP.addressRegion,
      postal_code: STORE_NAP.postalCode,
      country: STORE_NAP.addressCountry,
      latitude: STORE_NAP.latitude,
      longitude: STORE_NAP.longitude,
      hours: hoursLine(),
    },
    shipping: {
      standard_fee_pkr: BUSINESS_FACTS.delivery.standardFeePKR,
      bulky_fee_pkr: BUSINESS_FACTS.delivery.bulkyFeePKR,
      free_delivery: BUSINESS_FACTS.delivery.freeDelivery,
      body_kits: BUSINESS_FACTS.delivery.bodyKit.summary,
      lahore_eta_days: STORE_POLICY.shipping.cityETAs.lahore,
      other_cities: "Confirmed at checkout",
      cod_available: true,
    },
    returns: {
      window_days: STORE_POLICY.returns.windowDays,
      summary: returnsRefundRules(),
    },
    endpoints: {
      llms_txt: `${site}/llms.txt`,
      llms_full_txt: `${site}/llms-full.txt`,
      ai_txt: `${site}/ai.txt`,
      ai_catalog_json: `${site}/feed/ai-catalog.json`,
      ai_catalog_search: `${site}/ai/catalog`,
      merchant_feed: `${site}/feed/products.xml`,
      blog_rss: `${site}/feed`,
      sitemap: `${site}/sitemap.xml`,
      sitemap_images: `${site}/sitemap-images.xml`,
      well_known: `${site}/.well-known/ai.json`,
    },
    language: "en-PK",
    geo: {
      country: "PK",
      region: "Punjab",
      city: "Gujranwala",
    },
  };
}

/**
 * Filter catalog rows by free-text query and optional make/model.
 */
export function filterAiCatalogItems(items, { q = "", make = "", model = "", inStockOnly = false } = {}) {
  let rows = Array.isArray(items) ? items : [];
  const query = String(q || "")
    .trim()
    .toLowerCase();
  const makeQ = String(make || "")
    .trim()
    .toLowerCase();
  const modelQ = String(model || "")
    .trim()
    .toLowerCase();

  if (inStockOnly) rows = rows.filter((r) => r.in_stock);
  if (query) {
    rows = rows.filter((r) => {
      const blob = [
        r.name,
        r.slug,
        r.short_description,
        ...(r.categories || []),
        ...(r.fitment?.vehicles || []).map((v) => v.label),
      ]
        .join(" ")
        .toLowerCase();
      return query.split(/\s+/).every((tok) => blob.includes(tok));
    });
  }
  if (makeQ || modelQ) {
    rows = rows.filter((r) => {
      if (r.fitment?.universal) return true;
      return (r.fitment?.vehicles || []).some((v) => {
        const mk = String(v.make || "").toLowerCase();
        const md = String(v.model || "").toLowerCase();
        if (makeQ && !mk.includes(makeQ)) return false;
        if (modelQ && !md.includes(modelQ)) return false;
        return true;
      });
    });
  }
  return rows;
}
