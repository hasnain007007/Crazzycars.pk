/**
 * Vehicle page data helpers — products for a generation slug.
 */
import { PRODUCT_CHOICE_SELECT } from "@/lib/productChoiceSelect";
import CarCatalog from "@/lib/models/CarCatalog.model";
import Product from "@/lib/models/Product.model";
import Vehicle from "@/lib/models/Vehicle.model";
import { VEHICLE_HANDLE_ALIASES } from "@/lib/categoryHandleAliases";
import {
  findCatalogModelByExactId,
  findCatalogModelByExactSlug,
  mediaImageUrl,
  resolveVehicleImageUrl,
  mergeCatalogCopyOntoVehicle,
} from "@/lib/carCatalogCopy";
import {
  buildVehiclePageProductFilter,
  enrichVehicleCatalogGeneration,
} from "@/lib/productVehicleQuery";
import { effectiveUnitPrice, isSaleCurrentlyActive } from "@/lib/storePricing";
import { STOREFRONT_PRODUCT_FILTER } from "@/lib/productVisibility";
import { productRequiresOptions } from "@/lib/storeSerialize";
import { productAllowsCod } from "@/lib/codEligibility";
import { productIsBulkyForShipping } from "@/lib/bulkyShipping";
import { rejectTitleModelConflicts } from "@/lib/fitment/modelConflict";

export {
  findCatalogModelByExactId,
  findCatalogModelByExactSlug,
  mergeCatalogCopyOntoVehicle,
} from "@/lib/carCatalogCopy";

function escapeRegex(s) {
  return String(s || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

/** Clean catalog model labels like "toyota mark X" → "Mark X". */
export function cleanVehicleModelName(makeName, modelName) {
  let model = String(modelName || "").trim();
  const make = String(makeName || "").trim();
  if (!model) return model;
  if (make) {
    const prefix = new RegExp(`^${escapeRegex(make)}\\s+`, "i");
    model = model.replace(prefix, "").trim();
  }
  return model.replace(/\s+/g, " ").trim() || String(modelName || "").trim();
}

function buildVehicleSlug(makeName, modelName, yearFrom, generation, catalogSlug) {
  const makeSlug = slugify(makeName);
  const cleanedModel = cleanVehicleModelName(makeName, modelName);
  const fromCatalog = slugify(catalogSlug || "");
  if (fromCatalog && (fromCatalog.startsWith(`${makeSlug}-`) || fromCatalog.includes(makeSlug))) {
    return fromCatalog;
  }
  const parts = [makeName, cleanedModel, yearFrom];
  if (generation) parts.push(generation);
  return slugify(parts.filter(Boolean).join("-")) || slugify(`${makeName}-${cleanedModel}-${yearFrom}`);
}

/**
 * Find or create the Vehicle that powers /cars/[slug] from a Car Catalog model.
 */
export async function ensureVehicleFromCatalog(make, model) {
  const makeName = String(make?.name || "").trim();
  const rawModelName = String(model?.name || model?.model || "").trim();
  const modelName = cleanVehicleModelName(makeName, rawModelName);
  const yearsArr = Array.isArray(model?.years)
    ? model.years.map(Number).filter((n) => Number.isFinite(n))
    : [];
  const yearFrom =
    Number(model?.yearFrom) ||
    (yearsArr.length ? Math.min(...yearsArr) : 0) ||
    new Date().getFullYear() - 10;
  let yearToFinal = null;
  if (model?.yearTo != null && model.yearTo !== "") {
    yearToFinal = Number(model.yearTo);
  } else if (yearsArr.length) {
    yearToFinal = Math.max(...yearsArr);
  }
  if (!Number.isFinite(yearToFinal)) yearToFinal = null;
  const generation = String(model?.generation || model?.nickname || "").trim();
  const catalogModelSlug = slugify(model?.slug || "");
  const slug = buildVehicleSlug(makeName, modelName, yearFrom, generation, catalogModelSlug);
  const displayName = String(model?.displayName || "").trim()
    ? String(model.displayName).trim()
    : generation
    ? `${makeName} ${modelName} ${generation}`
    : `${makeName} ${modelName}${yearFrom ? ` (${yearFrom}–${!yearToFinal || yearToFinal >= new Date().getFullYear() ? "Present" : yearToFinal})` : ""}`;

  let vehicle =
    (catalogModelSlug
      ? await Vehicle.findOne({ catalogModelSlug }).lean()
      : null) ||
    (await Vehicle.findOne({ slug }).lean()) ||
    (await Vehicle.findOne({
      make: new RegExp(`^${escapeRegex(makeName)}$`, "i"),
      model: new RegExp(`^${escapeRegex(modelName)}$`, "i"),
      yearFrom,
      ...(generation
        ? { generation: new RegExp(`^${escapeRegex(generation)}$`, "i") }
        : {}),
    }).lean());

  if (!vehicle) {
    // Also match older bad labels where generation was stored as model.
    if (generation) {
      vehicle = await Vehicle.findOne({
        make: new RegExp(`^${escapeRegex(makeName)}$`, "i"),
        model: new RegExp(`^${escapeRegex(generation)}$`, "i"),
        yearFrom,
      }).lean();
    }
  }

  if (!vehicle) {
    try {
      const created = await Vehicle.create({
        make: makeName,
        model: modelName,
        generation,
        displayName,
        yearFrom,
        yearTo: yearToFinal,
        slug,
        catalogModelSlug,
        image: resolveVehicleImageUrl(model?.image, model?.slug) || "",
        isActive: model?.isActive !== false,
        sortOrder: Number(model?.popularOrder) || 0,
      });
      vehicle = created.toObject();
    } catch (err) {
      // Race / prior inactive doc with same unique slug.
      if (err?.code === 11000) {
        vehicle =
          (await Vehicle.findOne({ slug }).lean()) ||
          (catalogModelSlug ? await Vehicle.findOne({ catalogModelSlug }).lean() : null);
      }
      if (!vehicle) throw err;
    }
  }

  const patch = {};
  // Imported records can lack these fields altogether (not just false/empty), which left
  // "undefined" on the page and kept the car out of the sitemap and car lists.
  if (vehicle.isActive !== true) patch.isActive = true;
  if (!String(vehicle.displayName || "").trim()) patch.displayName = displayName;
  if (catalogModelSlug && !vehicle.catalogModelSlug) patch.catalogModelSlug = catalogModelSlug;
  if (yearFrom && !vehicle.yearFrom) patch.yearFrom = yearFrom;
  if (yearToFinal != null && (vehicle.yearTo == null || vehicle.yearTo === "")) {
    patch.yearTo = yearToFinal;
  }
  const img = resolveVehicleImageUrl(model?.image, model?.slug) || "";
  if (img && !mediaImageUrl(vehicle.image)) patch.image = img;
  if (Object.keys(patch).length) {
    await Vehicle.updateOne({ _id: vehicle._id }, { $set: patch });
    vehicle = { ...vehicle, ...patch };
  }

  return vehicle;
}

/**
 * Task 6 hubs that must resolve even before Car Catalog Mongo is re-seeded.
 * ensureVehicleFromCatalog still creates the Vehicle doc on first hit.
 */
const STATIC_HUB_FALLBACKS = Object.freeze({
  "suzuki-swift-2010-2021": {
    make: { name: "Suzuki", slug: "suzuki" },
    model: {
      name: "Swift",
      generation: "2010–2021",
      yearFrom: 2010,
      yearTo: 2021,
      slug: "suzuki-swift-2010-2021",
      image: "/vehicle-photos/suzuki-swift-2010-2021.webp",
    },
  },
  "honda-fit-gp5-2013-2017": {
    make: { name: "Honda", slug: "honda" },
    model: {
      name: "Fit",
      generation: "GP5",
      yearFrom: 2013,
      yearTo: 2017,
      slug: "honda-fit-gp5-2013-2017",
      image: "/vehicle-photos/honda-fit-gp5-2013-2017.webp",
    },
  },
  // Opened by the owner, 19 Dec 2026: the imported car record had no name or active flag.
  "hyundai-elantra-ad-2016-2020": {
    make: { name: "Hyundai", slug: "hyundai" },
    model: {
      name: "Elantra",
      displayName: "Hyundai Elantra (2016–2020)",
      generation: "AD / Old shape",
      yearFrom: 2016,
      yearTo: 2020,
      slug: "hyundai-elantra-ad-2016-2020",
      image: "/vehicle-photos/hyundai-elantra-ad-2016-2020.webp",
    },
  },
});

async function resolveFromCarCatalogSlug(slug) {
  const want = String(slug || "").trim().toLowerCase();
  if (!want) return null;
  const make = await CarCatalog.findOne({
    isActive: true,
    "models.slug": want,
  }).lean();
  if (make) {
    const model = (make.models || []).find(
      (m) => String(m.slug || "").toLowerCase() === want && m.isActive !== false
    );
    if (model) return ensureVehicleFromCatalog(make, model);
  }
  const fallback = STATIC_HUB_FALLBACKS[want];
  if (fallback) {
    return ensureVehicleFromCatalog(fallback.make, fallback.model);
  }
  return null;
}

/**
 * Merge Car Catalog SEO copy onto a Vehicle doc.
 * Bind by public slug (preferred) or nested model ObjectId only — never make+base-model fuzzy join.
 *
 * @param {object} vehicle
 * @param {{ preferredSlug?: string }} [opts] URL /cars/[slug] — wins over Vehicle.catalogModelSlug
 */
export async function enrichVehicleCatalogCopy(vehicle, opts = {}) {
  if (!vehicle || typeof vehicle !== "object") return vehicle;

  const preferredSlug = String(opts.preferredSlug || "")
    .trim()
    .toLowerCase();
  const slugCandidates = [
    ...new Set(
      [preferredSlug, vehicle.catalogModelSlug, vehicle.slug]
        .map((s) => String(s || "").trim().toLowerCase())
        .filter(Boolean)
    ),
  ];

  let hit = null;
  for (const want of slugCandidates) {
    const make = await CarCatalog.findOne({
      isActive: true,
      "models.slug": want,
    }).lean();
    if (!make) continue;
    hit = findCatalogModelByExactSlug([make], want);
    if (hit) break;
  }

  if (!hit) {
    const genId =
      vehicle.catalogGenerationId ||
      vehicle.catalogModelId ||
      vehicle.generationId ||
      null;
    if (genId) {
      const make = await CarCatalog.findOne({
        isActive: true,
        "models._id": genId,
      }).lean();
      if (make) hit = findCatalogModelByExactId([make], genId);
    }
  }

  if (!hit?.model) return vehicle;
  return mergeCatalogCopyOntoVehicle(vehicle, hit.model);
}

/**
 * Existing vehicle only (no catalog auto-create). Used for Shopify-era root URLs.
 */
export async function findExistingVehicleSlug(raw) {
  const slug = String(raw || "").trim().toLowerCase();
  if (!slug) return null;
  const ci = { $regex: `^${escapeRegex(slug)}$`, $options: "i" };
  const active = { isActive: { $ne: false } };
  const row =
    (await Vehicle.findOne({ ...active, slug }).select("slug").lean()) ||
    (await Vehicle.findOne({ ...active, shopifyHandle: ci }).select("slug").lean()) ||
    (await Vehicle.findOne({ ...active, catalogModelSlug: slug }).select("slug").lean());
  if (row?.slug) return String(row.slug);
  const mapped = VEHICLE_HANDLE_ALIASES[slug];
  if (mapped) {
    const aliased = await Vehicle.findOne({ ...active, slug: mapped }).select("slug").lean();
    if (aliased?.slug) return String(aliased.slug);
    return mapped;
  }
  return null;
}

/**
 * Resolve active vehicle by Vehicle.slug, Shopify handle, OR Car Catalog model.slug (auto-creates Vehicle).
 */
export async function loadVehicleBySlug(slugStr) {
  const slug = String(slugStr || "").trim().toLowerCase();
  if (!slug) return null;

  const withCopy = (vehicle) => {
    if (!vehicle) return null;
    // Draft text waiting for the owner must never reach the page.
    const { seoDraft: _draft, ...live } = vehicle;
    return enrichVehicleCatalogCopy(live, { preferredSlug: slug });
  };

  let vehicle = await Vehicle.findOne({ slug, isActive: true }).lean();
  if (vehicle) return withCopy(vehicle);

  vehicle = await Vehicle.findOne({ catalogModelSlug: slug, isActive: true }).lean();
  if (vehicle) return withCopy(vehicle);

  const handleCi = { $regex: `^${escapeRegex(slug)}$`, $options: "i" };
  vehicle = await Vehicle.findOne({
    isActive: { $ne: false },
    shopifyHandle: handleCi,
  }).lean();
  if (vehicle) return withCopy(vehicle);

  const mapped = VEHICLE_HANDLE_ALIASES[slug];
  if (mapped && mapped !== slug) {
    vehicle = await Vehicle.findOne({ slug: mapped, isActive: { $ne: false } }).lean();
    if (vehicle) return withCopy(vehicle);
  }

  const fromCatalog = await resolveFromCarCatalogSlug(slug);
  return withCopy(fromCatalog);
}

/**
 * Products for a vehicle generation page.
 * Primary: compatibleVehicles ObjectId. Legacy make+model+year only when no ObjectIds.
 * See buildVehiclePageProductFilter — exact model match, year overlap required.
 */
export async function loadProductsForVehicle(vehicleOrId, { limit = 200 } = {}) {
  if (!vehicleOrId) return [];

  let vehicle = vehicleOrId;
  if (typeof vehicleOrId !== "object" || !vehicleOrId.make) {
    vehicle = await Vehicle.findById(vehicleOrId).lean();
  }
  if (!vehicle?._id) return [];

  vehicle = await enrichVehicleCatalogGeneration(vehicle);

  const products = await Product.find(buildVehiclePageProductFilter(vehicle))
    .select(
      `name slug media pricing inventory status featured newArrival categories isUniversal rating averageRating ratingAverage reviewCount totalReviews numReviews shortDescription articleNo brand gtin ean mpn partNumber createdAt ${PRODUCT_CHOICE_SELECT}`
    )
    .populate("categories", "name slug")
    .sort({ featured: -1, createdAt: -1 })
    .limit(limit)
    .lean();
  // Safety net: hide SKUs whose title clearly names a sibling model (e.g. Alto on Swift).
  // Data corrections still require a dry-run migration — this only protects the hub UI/SEO.
  const { kept, rejected } = rejectTitleModelConflicts(products, vehicle);
  if (rejected.length && process.env.NODE_ENV !== "production") {
    console.warn(
      `[fitment] title-model conflicts on /cars/${vehicle.slug}:`,
      rejected.map((r) => `${r.product?.slug}:${r.reason}`).join(", ")
    );
  }
  return kept;
}

export function serializeVehicleProduct(p) {
  const images = Array.isArray(p.media?.images) ? p.media.images : [];
  const main = images.find((i) => i.isMain) || images[0];
  const regular = Number(p.pricing?.regularPrice) || 0;
  const onSale = isSaleCurrentlyActive(p.pricing, new Date(), p);
  const price = effectiveUnitPrice(p) || regular;
  const compare = onSale && regular > price ? regular : null;
  const salePrice = onSale ? Number(p.pricing?.salePrice) || 0 : 0;
  return {
    id: p?._id != null ? String(p._id) : String(p?.id || ""),
    _id: p?._id != null ? String(p._id) : String(p?.id || ""),
    name: p.name,
    slug: p.slug,
    href: `/${p.slug}`,
    image: main?.url || "",
    images: images.map((i) => i?.url).filter(Boolean),
    media: { images: images.map((i) => ({ url: i?.url || "", isMain: !!i?.isMain })) },
    price,
    compareAtPrice: compare,
    compareAt: compare || regular,
    salePrice,
    regularPrice: regular,
    isOnSale: onSale,
    featured: Boolean(p.featured),
    newArrival: Boolean(p.newArrival),
    createdAt: p.createdAt || null,
    shortDescription: p.shortDescription || "",
    articleNo: p.articleNo || p.inventory?.sku || "",
    brand: p.brand || "CrazzyCars.pk",
    sku: p.articleNo || p.inventory?.sku || "",
    gtin: p.gtin || p.ean || "",
    mpn: p.mpn || p.partNumber || "",
    categories: Array.isArray(p.categories)
      ? p.categories
          .map((c) =>
            typeof c === "object" && c
              ? { id: c._id?.toString?.(), name: c.name, slug: c.slug }
              : null
          )
          .filter((c) => c?.name)
      : [],
    rating: Number(p.rating) || 0,
    averageRating: Number(p.averageRating) || Number(p.ratingAverage) || Number(p.rating) || 0,
    reviewCount: Number(p.reviewCount) || Number(p.totalReviews) || Number(p.numReviews) || 0,
    inventory: p.inventory || {},
    inStock:
      Number(p.inventory?.quantity || 0) > 0 || p.inventory?.allowBackorder === true,
    isUniversal: Boolean(p.isUniversal),
    requiresOptions: productRequiresOptions(p),
    codEnabled: productAllowsCod(p),
    isBulky: productIsBulkyForShipping(p),
    advancePercentRequired: Math.min(100, Math.max(0, Number(p.advancePercentRequired) || 0)),
  };
}

/**
 * Slugs of Vehicle docs that have ≥1 storefront-visible product via compatibleVehicles.
 * Used to hide empty cars from homepage Shop by Vehicle (records stay in Mongo).
 */
export async function vehicleSlugsWithStorefrontProducts() {
  const rows = await Product.aggregate([
    {
      $match: {
        ...STOREFRONT_PRODUCT_FILTER,
        compatibleVehicles: { $exists: true, $type: "array", $ne: [] },
      },
    },
    { $unwind: "$compatibleVehicles" },
    { $group: { _id: "$compatibleVehicles" } },
  ]);
  if (!rows.length) return new Set();
  const docs = await Vehicle.find({
    _id: { $in: rows.map((r) => r._id) },
    isActive: { $ne: false },
  })
    .select("slug")
    .lean();
  return new Set(docs.map((v) => String(v.slug || "").trim()).filter(Boolean));
}

/** Vehicles that have at least one assigned product — same set as sitemap-cars.xml. */
export async function loadShopByCarIndex() {
  const withProducts = await vehicleSlugsWithStorefrontProducts();
  const vehicles = await Vehicle.find({ isActive: true })
    .select("slug make model displayName yearFrom yearTo generation nickname image")
    .sort({ make: 1, model: 1, yearFrom: 1 })
    .lean();

  return vehicles
    .filter((v) => v.slug && withProducts.has(String(v.slug)))
    .map((v) => ({
      slug: v.slug,
      make: v.make || "",
      model: v.model || "",
      displayName: v.displayName || `${v.make || ""} ${v.model || ""}`.trim(),
      yearFrom: v.yearFrom ?? null,
      yearTo: v.yearTo ?? null,
      generation: v.generation || "",
      nickname: v.nickname || "",
      image: resolveVehicleImageUrl(v.image, v.slug),
    }));
}
