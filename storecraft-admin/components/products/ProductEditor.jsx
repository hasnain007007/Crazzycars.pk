/**
 * Full-page product create/edit form. One page scroll (no inner scroll areas): wide main
 * column for what the customer sees, a short settings sidebar, and a save bar that stays
 * under the top bar.
 */
"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, ExternalLink, Plus, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { normalizeMetaKeywords } from "@/lib/seoKeywords";
import { richTextPlainLength } from "@/lib/richTextPlain";
import { validateProductPricing } from "@/lib/productPriceRules";
import { generateSlugFromProductName } from "@/lib/slugify";
import { toDatetimeLocalValue } from "@/lib/datetimeLocal";
import { isBodyKitProduct } from "@/lib/codEligibility";
import { getStorefrontBaseUrl } from "@/lib/storefrontUrl";
import { TabBasicInfo } from "./TabBasicInfo";
import { InventoryFields } from "./TabPricing";
import { TabSettings } from "./TabSettings";
import TabMedia from "./TabMedia";
import { TabAddons } from "./TabAddons";
import { PriceFields, ShippingFields } from "./TabOptions";
import { EditorCard, SwitchRow, editorFieldClass, editorHelpClass, editorLabelClass } from "./EditorCard";
import { TabOrganisation } from "./TabOrganisation";
import { ProductSalesPanel } from "./ProductSalesPanel";
import TabVehicleFitment from "./TabVehicleFitment";
import {
  buildVehicleCompatibilityPayload,
  emptyVehicleCompatibility,
  vehicleCompatibilityFromProduct,
} from "@/lib/vehicleCompatibility";
import OnCarPreviewsEditor from "@/components/products/OnCarPreviewsEditor";

const TabSEO = dynamic(() => import("./TabSEO").then((m) => ({ default: m.TabSEO })), {
  loading: () => <div className="py-6 text-center text-sm text-slate-500">Loading SEO…</div>,
});

const TabVariations = dynamic(() => import("./TabVariations"), {
  loading: () => <div className="py-6 text-center text-sm text-slate-500">Loading variations…</div>,
});

const VAR_TYPE_SET = new Set([
  "color",
  "size",
  "style",
  "material",
  "weight",
  "gauge",
  "height",
  "your-size",
  "available-options",
  "additional-size",
  "internal-diameter",
  "custom",
]);

const STATUS_META = {
  active: { label: "Active", badge: "adm-badge-ok", help: "Shows on the website." },
  draft: { label: "Draft", badge: "", help: "Not on the website yet. Set Active when it's ready." },
  inactive: { label: "Hidden", badge: "adm-badge-warn", help: "Off the website. Kept for records and old orders." },
};

function scrollToSection(id) {
  if (typeof document === "undefined") return;
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function variantRowToForm(v) {
  const x = v || {};
  return {
    _id: x._id ? String(x._id) : "",
    combination: Array.isArray(x.combination) ? [...x.combination] : [],
    price: x.price === 0 ? 0 : x.price ?? "",
    compareAtPrice: x.compareAtPrice === 0 ? 0 : x.compareAtPrice ?? "",
    weight: x.weight === 0 ? 0 : x.weight ?? "",
    weightUnit: ["kg", "g", "lb", "oz"].includes(x.weightUnit) ? x.weightUnit : "g",
    additionalShippingWeight: x.additionalShippingWeight === 0 ? 0 : x.additionalShippingWeight ?? "",
    shippingPriceSurcharge: x.shippingPriceSurcharge === 0 ? 0 : x.shippingPriceSurcharge ?? "",
    stock: x.stock === 0 ? 0 : x.stock ?? "",
    sku: x.sku || "",
    trackStock: x.trackStock !== false,
    isAvailable: x.isAvailable !== false,
    image: x.image?.url
      ? {
          url: x.image.url,
          publicId: x.image.publicId || "",
          altText: x.image.altText || "",
          imageName: x.image.imageName || "",
          width: x.image.width,
          height: x.image.height,
        }
      : { url: "", publicId: "", altText: "", imageName: "", width: undefined, height: undefined },
  };
}

function variationOptionToForm(o) {
  if (typeof o === "string") {
    const t = String(o).trim();
    return {
      value: t,
      additionalPrice: "",
      weight: "",
      weightUnit: "g",
      additionalShippingWeight: "",
      shippingWeightUnit: "g",
      shippingPriceSurcharge: "",
      stock: "",
      sku: "",
    };
  }
  const x = o || {};
  return {
    value: x.value || "",
    additionalPrice: x.additionalPrice === 0 ? 0 : x.additionalPrice ?? "",
    weight: x.weight === 0 ? 0 : x.weight ?? "",
    weightUnit: ["kg", "g", "lb", "oz"].includes(x.weightUnit) ? x.weightUnit : "g",
    additionalShippingWeight: x.additionalShippingWeight === 0 ? 0 : x.additionalShippingWeight ?? "",
    shippingWeightUnit: ["kg", "g", "lb", "oz"].includes(x.shippingWeightUnit)
      ? x.shippingWeightUnit
      : ["kg", "g", "lb", "oz"].includes(x.weightUnit)
        ? x.weightUnit
        : "g",
    shippingPriceSurcharge: x.shippingPriceSurcharge === 0 ? 0 : x.shippingPriceSurcharge ?? "",
    stock: x.stock === 0 ? 0 : x.stock ?? "",
    sku: x.sku || "",
  };
}

function emptyForm() {
  return {
    name: "",
    slug: "",
    articleNo: "",
    ean: "",
    categories: [],
    shortDescription: "",
    longDescription: "",
    pricing: {
      regularPrice: "",
      salePrice: "",
      costPerItem: "",
      saleSchedule: { enabled: false, startDate: "", endDate: "" },
    },
    inventory: {
      quantity: 0,
      lowStockThreshold: 5,
      weight: "",
      weightUnit: "g",
      sku: "",
      trackInventory: true,
      allowBackorder: false,
    },
    media: { images: [], videos: [], videoUrl: "", videoType: "" },
    variations: [],
    simpleVariations: [],
    variationCombinations: [],
    variationTypes: [],
    variationOptions: [],
    variants: [],
    customSizing: {
      enabled: false,
      title: "Enter Your Measurements",
      description: "Enter your measurements for a perfect fit",
      unit: "cm",
      fields: [],
    },
    addOns: [],
    recommendedProducts: [],
    onCarPreviews: [],
    features: [],
    specifications: [],
    seo: { metaTitle: "", metaDescription: "", metaKeywords: [] },
    status: "draft",
    featured: false,
    isDeal: false,
    newArrival: false,
    codEnabled: true,
    codEligible: true,
    isBulky: false,
    advancePercentRequired: 0,
    segment: "car",
    isUniversal: false,
    compatibleCars: [],
    vehicleCompatibility: emptyVehicleCompatibility(),
    productType: "",
    vendor: "",
    genuineBrand: "",
    installSteps: [],
    inTheBox: [],
    fitmentNotes: "",
    searchSynonyms: [],
    collections: [],
    tags: [],
  };
}

function setFormPath(prev, path, value) {
  const next = JSON.parse(JSON.stringify(prev));
  const keys = path.split(".");
  let o = next;
  for (let i = 0; i < keys.length - 1; i++) {
    const k = keys[i];
    if (o[k] == null || typeof o[k] !== "object") o[k] = {};
    else o[k] = { ...o[k] };
    o = o[k];
  }
  o[keys[keys.length - 1]] = value;
  return next;
}

function productToForm(p) {
  return {
    name: p.name || "",
    slug: p.slug || "",
    articleNo: p.articleNo || "",
    ean: p?.ean || "",
    categories: (p.categories || []).map((c) => String(typeof c === "object" ? c._id : c)),
    shortDescription: p.shortDescription || "",
    longDescription: p.longDescription || "",
    pricing: {
      regularPrice: p.pricing?.regularPrice ?? "",
      salePrice: p.pricing?.salePrice ?? "",
      costPerItem: p.pricing?.costPerItem ?? "",
      saleSchedule: {
        enabled: Boolean(p.pricing?.saleSchedule?.enabled),
        startDate: p.pricing?.saleSchedule?.startDate ? toDatetimeLocalValue(p.pricing.saleSchedule.startDate) : "",
        endDate: p.pricing?.saleSchedule?.endDate ? toDatetimeLocalValue(p.pricing.saleSchedule.endDate) : "",
      },
    },
    inventory: {
      quantity: p.inventory?.quantity ?? 0,
      lowStockThreshold: p.inventory?.lowStockThreshold ?? 5,
      weight: p.inventory?.weight ?? "",
      weightUnit: p.inventory?.weightUnit || "g",
      sku: p.inventory?.sku || "",
      trackInventory: p.inventory?.trackInventory !== false && p.inventory?.trackQuantity !== false,
      allowBackorder: p.inventory?.allowBackorder === true,
    },
    media: {
      images: (p.media?.images || []).map((img, index) => ({
        url: img.url || "",
        publicId: img.publicId || "",
        originalSize: img.originalSize,
        finalSize: img.finalSize,
        isMain: Boolean(img.isMain),
        altText: img.altText || "",
        imageName: img.imageName || "",
        width: img.width,
        height: img.height,
        focalPoint:
          img.focalPoint && Number.isFinite(Number(img.focalPoint.x)) && Number.isFinite(Number(img.focalPoint.y))
            ? { x: Number(img.focalPoint.x), y: Number(img.focalPoint.y) }
            : undefined,
        _localId: img._localId || img.publicId || `loaded-${index}-${String(img.url || "").slice(-24)}`,
      })),
      videoUrl: p.media?.videoUrl || "",
      videos: Array.isArray(p.media?.videos) ? p.media.videos : [],
      videoType: ["youtube", "mp4"].includes(p.media?.videoType) ? p.media.videoType : "",
    },
    variations: (p.variations || []).map((v) => ({
      _id: v._id ? String(v._id) : "",
      type: VAR_TYPE_SET.has(String(v.type || "").toLowerCase()) ? String(v.type).toLowerCase() : "custom",
      name: v.name || "",
      options: Array.isArray(v.options) ? v.options.map(variationOptionToForm) : [],
    })),
    simpleVariations: Array.isArray(p.simpleVariations) ? p.simpleVariations : [],
    variationCombinations: Array.isArray(p.variationCombinations) ? p.variationCombinations : [],
    variationTypes: (p.variationTypes || []).map((t, i) => ({
      _id: t._id ? String(t._id) : "",
      name: t.name || "",
      type: VAR_TYPE_SET.has(String(t.type || "").toLowerCase()) ? String(t.type).toLowerCase() : "custom",
      position: Number.isFinite(Number(t.position)) ? Number(t.position) : i + 1,
    })),
    variationOptions: (p.variationOptions || []).map((o, i) => ({
      _id: o._id ? String(o._id) : "",
      typeName: o.typeName || "",
      value: o.value || "",
      position: Number.isFinite(Number(o.position)) ? Number(o.position) : i + 1,
    })),
    variants: (p.variants || []).map(variantRowToForm),
    customSizing: {
      enabled: Boolean(p.customSizing?.enabled),
      title: p.customSizing?.title || "Enter Your Measurements",
      description: p.customSizing?.description || "Enter your measurements for a perfect fit",
      unit: ["cm", "inches", "both"].includes(p.customSizing?.unit) ? p.customSizing.unit : "cm",
      fields: Array.isArray(p.customSizing?.fields)
        ? p.customSizing.fields.map((f) => ({
            fieldName: f.fieldName || "",
            label: f.label || "",
            placeholder: f.placeholder || "",
            required: f.required !== false,
            minValue: f.minValue ?? "",
            maxValue: f.maxValue ?? "",
            helpText: f.helpText || "",
          }))
        : [],
    },
    addOns: (p.addOns || []).map((a) => ({
      name: a.name || "",
      price: a.price ?? 0,
      required: Boolean(a.required),
    })),
    onCarPreviews: (p.onCarPreviews || []).map((r) => ({
      car: r?.car || "",
      vehicleSlug: r?.vehicleSlug || "",
      image: r?.image || "",
      aiGenerated: r?.aiGenerated === true,
    })),
    recommendedProducts: (p.recommendedProducts || [])
      .map((rp) => {
        if (rp && typeof rp === "object" && (rp.name || rp.slug)) {
          const imgs = rp.media?.images || [];
          const main = imgs.find((i) => i?.isMain) || imgs[0];
          return {
            _id: String(rp._id || rp.id),
            name: rp.name || "",
            slug: rp.slug || "",
            image: main?.url || "",
            status: rp.status || "",
          };
        }
        const id = String(rp?._id || rp || "").trim();
        return id ? { _id: id, name: "", slug: "", image: "", status: "" } : null;
      })
      .filter(Boolean),
    features: p.features?.length ? [...p.features] : [],
    specifications: Array.isArray(p.specifications) ? p.specifications.map((s) => ({ label: s.label || "", value: s.value || "" })) : [],
    seo: {
      metaTitle: p.seo?.metaTitle || "",
      metaDescription: p.seo?.metaDescription || "",
      metaKeywords: normalizeMetaKeywords(p.seo?.metaKeywords),
    },
    status: p.status || "draft",
    featured: Boolean(p.featured || p.isFeatured),
    isDeal: Boolean(p.isDeal),
    newArrival: Boolean(p.newArrival),
    codEnabled: p.codEligible !== false && p.codEnabled !== false,
    codEligible: p.codEligible !== false && p.codEnabled !== false,
    isBulky: p.isBulky === true,
    advancePercentRequired: Math.min(100, Math.max(0, Number(p.advancePercentRequired) || 0)),
    segment: p.segment === "bike" ? "bike" : "car",
    ...(() => {
      const fit = vehicleCompatibilityFromProduct(p);
      const synced = buildVehicleCompatibilityPayload(fit);
      return {
        vehicleCompatibility: fit,
        isUniversal: synced.isUniversal,
        compatibleCars: synced.compatibleCars,
      };
    })(),
    productType: p.productType || "",
    vendor: p.vendor || "",
    genuineBrand: p.genuineBrand || "",
    installSteps: Array.isArray(p.installSteps) ? p.installSteps : [],
    inTheBox: Array.isArray(p.inTheBox) ? p.inTheBox : [],
    fitmentNotes: p.fitmentNotes || "",
    searchSynonyms: Array.isArray(p.searchSynonyms) ? p.searchSynonyms : [],
    collections: Array.isArray(p.collections) ? [...p.collections] : [],
    tags: Array.isArray(p.tags) ? [...p.tags] : [],
  };
}

function buildApiPayload(form) {
  const regularPrice = Number(form.pricing.regularPrice);
  const saleRaw = form.pricing.salePrice;
  const costRaw = form.pricing.costPerItem;
  const slugTrimmed = String(form.slug || "").trim();
  const slugFinal = slugTrimmed || generateSlugFromProductName(form.name || "") || undefined;
  return {
    name: form.name.trim(),
    slug: slugFinal,
    segment: form.segment === "bike" ? "bike" : "car",
    articleNo: form.articleNo.trim(),
    ean: form.ean || "",
    categories: form.categories,
    shortDescription: form.shortDescription,
    longDescription: form.longDescription,
    pricing: {
      regularPrice,
      salePrice: saleRaw === "" || saleRaw === null || saleRaw === undefined ? null : Number(saleRaw),
      costPerItem:
        costRaw === "" || costRaw === null || costRaw === undefined ? 0 : Math.max(0, Number(costRaw) || 0),
      saleSchedule: {
        enabled: Boolean(form.pricing.saleSchedule?.enabled),
        startDate:
          form.pricing.saleSchedule?.enabled && form.pricing.saleSchedule?.startDate
            ? new Date(form.pricing.saleSchedule.startDate).toISOString()
            : null,
        endDate:
          form.pricing.saleSchedule?.enabled && form.pricing.saleSchedule?.endDate
            ? new Date(form.pricing.saleSchedule.endDate).toISOString()
            : null,
      },
    },
    inventory: {
      quantity: Math.max(0, Number(form.inventory.quantity) || 0),
      stock: Math.max(0, Number(form.inventory.quantity) || 0),
      stockQuantity: Math.max(0, Number(form.inventory.quantity) || 0),
      lowStockThreshold: Math.max(0, Number(form.inventory.lowStockThreshold) || 0),
      weight: form.inventory.weight === "" ? undefined : Number(form.inventory.weight),
      weightUnit: form.inventory.weightUnit || "g",
      sku: form.inventory.sku.trim(),
      trackInventory: form.inventory.trackInventory,
      trackQuantity: form.inventory.trackInventory,
      allowBackorder: form.inventory.allowBackorder === true,
    },
    media: {
      images: (form.media.images || []).map((img) => ({
        ...img,
        altText: img.altText || form.name || "Product image",
        imageName: img.imageName || form.name || "",
      })),
      videos: Array.isArray(form.media.videos) ? form.media.videos : [],
      videoUrl: String(form.media.videoUrl || "").trim(),
      videoType: ["youtube", "mp4"].includes(form.media.videoType) ? form.media.videoType : "",
    },
    variations: form.variations,
    simpleVariations: form.simpleVariations,
    variationCombinations: form.variationCombinations,
    variationTypes: form.variationTypes,
    variationOptions: form.variationOptions,
    variants: form.variants,
    customSizing: {
      enabled: Boolean(form.customSizing?.enabled),
      title: String(form.customSizing?.title || "Enter Your Measurements").trim(),
      description: String(form.customSizing?.description || "Enter your measurements for a perfect fit").trim(),
      unit: ["cm", "inches", "both"].includes(form.customSizing?.unit) ? form.customSizing.unit : "cm",
      fields: Array.isArray(form.customSizing?.fields)
        ? form.customSizing.fields
            .map((f) => ({
              fieldName: String(f?.fieldName || "").trim(),
              label: String(f?.label || "").trim(),
              placeholder: String(f?.placeholder || "").trim(),
              required: f?.required !== false,
              minValue: f?.minValue === "" || f?.minValue == null ? undefined : Number(f.minValue),
              maxValue: f?.maxValue === "" || f?.maxValue == null ? undefined : Number(f.maxValue),
              helpText: String(f?.helpText || "").trim(),
            }))
            .filter((f) => f.fieldName && f.label)
        : [],
    },
    addOns: form.addOns.filter((a) => a.name?.trim()),
    recommendedProducts: (form.recommendedProducts || [])
      .map((p) => String(p?._id || p?.id || p || "").trim())
      .filter(Boolean),
    onCarPreviews: (form.onCarPreviews || []).filter((r) => r.car?.trim() && r.image?.trim()),
    features: form.features.map((f) => f.trim()).filter(Boolean),
    specifications: (form.specifications || []).filter((s) => s.label?.trim() && s.value?.trim()),
    seo: form.seo,
    status: form.status,
    featured: form.featured,
    isDeal: Boolean(form.isDeal),
    newArrival: form.newArrival,
    codEnabled: form.codEligible !== false && form.codEnabled !== false,
    codEligible: form.codEligible !== false && form.codEnabled !== false,
    isBulky: form.isBulky === true,
    advancePercentRequired: Math.min(100, Math.max(0, Number(form.advancePercentRequired) || 0)),
    ...buildVehicleCompatibilityPayload(form.vehicleCompatibility || emptyVehicleCompatibility()),
    productType: String(form.productType || "").trim(),
    vendor: String(form.vendor || "").trim(),
    genuineBrand: String(form.genuineBrand || "").trim(),
    installSteps: form.installSteps || [],
    inTheBox: form.inTheBox || [],
    fitmentNotes: String(form.fitmentNotes || ""),
    searchSynonyms: form.searchSynonyms || [],
    collections: Array.isArray(form.collections) ? form.collections.map((s) => String(s || "").trim()).filter(Boolean) : [],
    tags: Array.isArray(form.tags) ? form.tags.map((s) => String(s || "").trim()).filter(Boolean) : [],
  };
}

export function ProductEditor({ mode, productId }) {
  const router = useRouter();
  const isEdit = mode === "edit";
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState(() => emptyForm());
  const [slugManual, setSlugManual] = useState(false);
  const [slugWarning, setSlugWarning] = useState("");
  const [categories, setCategories] = useState([]);
  const [saving, setSaving] = useState(false);
  const [saveOk, setSaveOk] = useState(false);
  const [autoSaveState, setAutoSaveState] = useState("idle");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [neighbors, setNeighbors] = useState({ previous: null, next: null });
  const [uploadWatermarkEnabled, setUploadWatermarkEnabled] = useState(false);
  const [mediaEditorContext, setMediaEditorContext] = useState(() => ({
    usedInProducts: 1,
    addedAtLabel: mode === "edit" ? "—" : "Not saved yet",
  }));
  const autosaveReadyRef = useRef(false);
  const autosaveLastPayloadRef = useRef("");
  const autosaveTimerRef = useRef(null);
  const slugManualRef = useRef(slugManual);
  slugManualRef.current = slugManual;

  const handleProductNameChange = useCallback((newName) => {
    setForm((prev) => {
      if (!slugManualRef.current) {
        const autoSlug = generateSlugFromProductName(newName);
        return { ...prev, name: newName, slug: autoSlug };
      }
      return { ...prev, name: newName };
    });
  }, []);

  const updateFormData = useCallback((path, value) => {
    setForm((prev) => setFormPath(prev, path, value));
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/categories?page=1&limit=500", { credentials: "include" });
        const json = await res.json();
        if (!cancelled && json.success) setCategories(json.data || []);
      } catch {
        if (!cancelled) setCategories([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isEdit) setSlugManual(false);
  }, [isEdit]);

  useEffect(() => {
    if (!isEdit || !productId) return;
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setLoadError("");
        autosaveReadyRef.current = false;
        const res = await fetch(`/api/products/${productId}`, { credentials: "include" });
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.error || "Product not found");
        if (!cancelled) {
          const loadedForm = productToForm(json.data);
          setForm(loadedForm);
          autosaveLastPayloadRef.current = JSON.stringify(buildApiPayload(loadedForm));
          autosaveReadyRef.current = true;
          const derivedFromTitle = generateSlugFromProductName(loadedForm.name || "").trim();
          const loadedSlug = String(loadedForm.slug || "").trim();
          setSlugManual(
            Boolean(loadedSlug && derivedFromTitle && loadedSlug !== derivedFromTitle)
          );
          const ca = json.data?.createdAt;
          setMediaEditorContext({
            usedInProducts: 1,
            addedAtLabel: ca ? new Date(ca).toLocaleDateString(undefined, { dateStyle: "medium" }) : "—",
          });
        }
      } catch (e) {
        if (!cancelled) {
          const msg = e.message || "Failed to load product";
          setLoadError(msg);
          toast.error(msg);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isEdit, productId]);

  useEffect(() => {
    if (!isEdit || !productId) {
      setNeighbors({ previous: null, next: null });
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/products/${productId}/neighbors`, { credentials: "include" });
        const json = await res.json();
        if (!cancelled && res.ok && json.success) {
          setNeighbors({ previous: json.previous || null, next: json.next || null });
        }
      } catch {
        if (!cancelled) setNeighbors({ previous: null, next: null });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isEdit, productId]);

  useEffect(() => {
    if (!isEdit || !productId || loading || saving || deleting) return;
    if (!autosaveReadyRef.current) return;

    const payload = buildApiPayload(form);
    const signature = JSON.stringify(payload);
    if (signature === autosaveLastPayloadRef.current) {
      // Back to what is already saved (e.g. a bad price was undone): nothing is pending.
      setAutoSaveState((st) => (st === "paused" || st === "error" ? "idle" : st));
      return;
    }

    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);

    // Don't autosave a half-typed price (e.g. new sale price entered before the new
    // regular price). The Price box shows the problem inline; autosave resumes as
    // soon as the pair is valid, so no error toasts pile up while typing.
    const priceCheck = validateProductPricing({
      regularPrice: payload.pricing.regularPrice,
      salePrice: payload.pricing.salePrice,
    });
    if (!priceCheck.ok) {
      setAutoSaveState("paused");
      return;
    }

    autosaveTimerRef.current = setTimeout(async () => {
      setAutoSaveState("saving");
      try {
        const res = await fetch(`/api/products/${productId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(payload),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setAutoSaveState("error");
          // One toast id: a repeated autosave failure replaces the last toast instead of stacking.
          if (json.error) toast.error(String(json.error), { id: "product-autosave-error" });
          return;
        }
        autosaveLastPayloadRef.current = signature;
        toast.dismiss("product-autosave-error");
        if (json.data?.slug && json.data.slug !== form.slug) {
          setForm((prev) => ({ ...prev, slug: json.data.slug }));
        }
        setAutoSaveState("saved");
        setTimeout(() => setAutoSaveState("idle"), 1200);
      } catch {
        setAutoSaveState("error");
      }
    }, 1100);

    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, [deleting, form, isEdit, loading, productId, saving]);

  const displaySlug = form.slug?.trim() || generateSlugFromProductName(form.name) || "product-name";

  const checkSlugAvailability = useCallback(async () => {
    const raw = String(form.slug || displaySlug || "").trim();
    if (!raw) return;
    try {
      const params = new URLSearchParams({ slug: raw });
      if (isEdit && productId) params.set("excludeId", String(productId));
      const res = await fetch(`/api/products/check-slug?${params.toString()}`, { credentials: "include" });
      const json = await res.json();
      if (!res.ok || !json.success) return;
      if (json.available) {
        setSlugWarning("");
        return;
      }
      if (json.suggestion && json.suggestion !== raw) {
        setForm((f) => ({ ...f, slug: json.suggestion }));
        setSlugWarning(`⚠ Slug already in use, will be saved as: ${json.suggestion}`);
      }
    } catch {
      /* ignore */
    }
  }, [displaySlug, form.slug, isEdit, productId]);

  const storeBase = getStorefrontBaseUrl();
  const previewUrl = `${storeBase}/${displaySlug}`;

  const handleSave = async () => {
    if (saving) return;
    if (!form.name.trim()) {
      toast.error("Product name is required");
      scrollToSection("product-section-basic");
      return;
    }
    if (richTextPlainLength(form.shortDescription) > 300) {
      toast.error("Short description must be 300 characters or less (plain text).");
      scrollToSection("product-section-basic");
      return;
    }
    const rp = Number(form.pricing.regularPrice);
    if (!Number.isFinite(rp) || rp < 0) {
      toast.error("Valid regular price is required");
      scrollToSection("product-section-pricing");
      return;
    }
    {
      const p = buildApiPayload(form).pricing;
      const priceCheck = validateProductPricing({ regularPrice: p.regularPrice, salePrice: p.salePrice });
      if (!priceCheck.ok) {
        toast.error(priceCheck.error, { id: "product-price-error" });
        scrollToSection("product-section-pricing");
        return;
      }
    }
    if (form.pricing?.saleSchedule?.enabled) {
      const { startDate, endDate } = form.pricing.saleSchedule;
      if (!startDate || !endDate) {
        toast.error("Set both sale start and end when scheduling a sale.");
        scrollToSection("product-section-pricing");
        return;
      }
      if (new Date(startDate) >= new Date(endDate)) {
        toast.error("Sale end must be after sale start.");
        scrollToSection("product-section-pricing");
        return;
      }
    }
    if (!form.articleNo || !String(form.articleNo).trim()) {
      toast.error("Article No is required before listing the product");
      document.getElementById("articleNo")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    setSaving(true);
    setSaveOk(false);
    const payload = buildApiPayload(form);
    try {
      if (!isEdit) {
        const res = await fetch("/api/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(payload),
        });
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.error || "Save failed");
        toast.success("Product saved!");
        setSaveOk(true);
        setTimeout(() => setSaveOk(false), 2000);
        const id = json.data?._id;
        if (id) router.push(`/catalog/products/${id}`);
        else router.push("/catalog/products");
        router.refresh();
        return;
      }
      const res = await fetch(`/api/products/${productId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Save failed");
      toast.success("Product saved!");
      setSaveOk(true);
      setTimeout(() => setSaveOk(false), 2000);
      if (json.data) {
        const savedForm = productToForm(json.data);
        // Mark the saved copy as the baseline so autosave doesn't send it again.
        autosaveLastPayloadRef.current = JSON.stringify(buildApiPayload(savedForm));
        setForm(savedForm);
      }
      setAutoSaveState("idle");
      router.refresh();
    } catch (e) {
      toast.error(e.message || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!productId) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/products/${productId}`, { method: "DELETE", credentials: "include" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Delete failed");
      toast.success("Product deleted");
      router.push("/catalog/products");
      router.refresh();
    } catch (e) {
      toast.error(e.message || "Delete failed");
    } finally {
      setDeleting(false);
      setDeleteOpen(false);
    }
  };

  // Cmd/Ctrl+S saves, like every other editor.
  const saveRef = useRef(handleSave);
  useEffect(() => {
    saveRef.current = handleSave;
  });
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && String(e.key).toLowerCase() === "s") {
        e.preventDefault();
        saveRef.current?.();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Warn before closing the tab when work would be lost: a new product not saved yet,
  // or an edit that autosave could not store.
  const hasUnsavedWork =
    (!isEdit && Boolean(form.name.trim() || (form.media.images || []).length)) ||
    (isEdit && (autoSaveState === "paused" || autoSaveState === "error"));
  useEffect(() => {
    if (!hasUnsavedWork || saving) return;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [hasUnsavedWork, saving]);

  const statusMeta = STATUS_META[form.status] || STATUS_META.draft;
  const imageCount = (form.media.images || []).length;
  const saveStateText = !isEdit
    ? "Not saved yet"
    : autoSaveState === "saving"
      ? "Saving…"
      : autoSaveState === "saved"
        ? "All changes saved"
        : autoSaveState === "paused"
          ? "Not saved — fix the price"
          : autoSaveState === "error"
            ? "Autosave failed — press Save"
            : "Changes save automatically";
  const saveStateTone =
    autoSaveState === "paused" || autoSaveState === "error" ? "text-red-700" : "text-[#616161]";

  if (loading) {
    return (
      <div className="w-full space-y-4">
        <div className="h-12 w-full animate-pulse rounded-lg bg-[#ebebeb]" />
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="h-[480px] animate-pulse rounded-xl bg-[#ebebeb]" />
          <div className="h-72 animate-pulse rounded-xl bg-[#ebebeb]" />
        </div>
      </div>
    );
  }

  if (isEdit && loadError) {
    return (
      <div className="adm-card mx-auto max-w-lg p-8 text-center">
        <h1 className="text-lg font-semibold text-[#111827]">Product not found</h1>
        <p className="mt-2 text-sm text-[#616161]">{loadError}</p>
        <Link href="/catalog/products" className="adm-btn adm-btn-primary mt-6">
          Back to products
        </Link>
      </div>
    );
  }

  const saveButton = (
    <button type="button" onClick={handleSave} disabled={saving} className="adm-btn adm-btn-primary min-w-[88px]">
      {saving ? "Saving…" : saveOk ? "Saved" : "Save"}
    </button>
  );

  return (
    <div className="w-full pb-10">
      {/* Save bar: stays under the top bar while the page scrolls. */}
      <div className="sticky top-14 z-[15] -mx-4 -mt-5 mb-5 border-b border-[#e3e3e3] bg-[var(--a-bg)]/95 px-4 py-2.5 backdrop-blur md:-mx-6 md:-mt-6 md:px-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Link
            href="/catalog/products"
            className="adm-icon-btn shrink-0"
            aria-label="Back to products"
            title="Back to products"
          >
            <ArrowLeft aria-hidden className="h-4 w-4" />
          </Link>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <h1 className="truncate text-[17px] font-semibold leading-6 text-[#303030]" title={form.name || undefined}>
              {form.name.trim() || (isEdit ? "Untitled product" : "New product")}
            </h1>
            <span className={`adm-badge shrink-0 ${statusMeta.badge}`}>{statusMeta.label}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`hidden text-xs sm:inline ${saveStateTone}`} aria-live="polite">
              {saveStateText}
            </span>
            {isEdit ? (
              <>
                <a
                  href={previewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="adm-btn"
                  title={form.status === "active" ? "Open on the website" : "Only visible once the product is Active"}
                >
                  <ExternalLink aria-hidden className="h-4 w-4" />
                  <span className="hidden md:inline">View</span>
                </a>
                <div className="flex">
                  <button
                    type="button"
                    className="adm-btn rounded-r-none px-2"
                    disabled={!neighbors.previous}
                    aria-label="Previous product"
                    title={neighbors.previous?.name || "No previous product"}
                    onClick={() => neighbors.previous?.id && router.push(`/catalog/products/${neighbors.previous.id}`)}
                  >
                    <ChevronLeft aria-hidden className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    className="adm-btn -ml-px rounded-l-none px-2"
                    disabled={!neighbors.next}
                    aria-label="Next product"
                    title={neighbors.next?.name || "No next product"}
                    onClick={() => neighbors.next?.id && router.push(`/catalog/products/${neighbors.next.id}`)}
                  >
                    <ChevronRight aria-hidden className="h-4 w-4" />
                  </button>
                </div>
              </>
            ) : null}
            {saveButton}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-5">
          <EditorCard id="product-section-basic" title="Title and description">
            <TabBasicInfo
              key={isEdit && productId ? String(productId) : "new"}
              form={form}
              setForm={setForm}
              onProductNameChange={handleProductNameChange}
              slugManual={slugManual}
              setSlugManual={setSlugManual}
              slugWarning={slugWarning}
              onSlugBlur={checkSlugAvailability}
              productId={isEdit ? productId : undefined}
              clearSlugWarning={() => setSlugWarning("")}
            />
          </EditorCard>

          <EditorCard
            id="product-section-media"
            title="Media"
            subtitle={`${imageCount} of 20 photos · the first photo is the main one · drag to reorder`}
            actions={
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#303030]">
                <button
                  type="button"
                  role="switch"
                  aria-checked={uploadWatermarkEnabled}
                  className="adm-switch"
                  onClick={() => setUploadWatermarkEnabled((v) => !v)}
                >
                  <span />
                </button>
                Watermark new uploads
              </label>
            }
          >
            <TabMedia
              value={form.media.images}
              onChange={(images) => updateFormData("media", { ...form.media, images })}
              enableWatermark
              multiple
              maxSizeMB={8}
              maxImageWidth={2400}
              uploadFolder="products"
              itemName={form.name || ""}
              existingImageCount={imageCount}
              watermarkEnabled={uploadWatermarkEnabled}
              onWatermarkEnabledChange={setUploadWatermarkEnabled}
              hideWatermarkToolbar
              hideHeading
              editorUsageContext={mediaEditorContext}
              videos={form.media.videos || []}
              onVideosChange={(videos) => updateFormData("media", { ...form.media, videos })}
              videoUrl={form.media.videoUrl || ""}
              videoType={form.media.videoType || ""}
              onVideoChange={({ videoUrl, videoType }) => updateFormData("media", { ...form.media, videoUrl, videoType })}
            />
          </EditorCard>

          <EditorCard id="product-section-pricing" title="Pricing">
            <PriceFields form={form} updateFormData={updateFormData} />
          </EditorCard>

          <EditorCard id="product-section-inventory" title="Inventory">
            <InventoryFields form={form} setForm={setForm} updateFormData={updateFormData} />
          </EditorCard>

          <EditorCard id="product-section-shipping" title="Shipping">
            <ShippingFields form={form} setForm={setForm} updateFormData={updateFormData} />
          </EditorCard>

          <EditorCard
            id="product-section-variations"
            title="Variants"
            subtitle="Colours, sizes or styles the customer picks from."
          >
            <TabVariations form={form} setForm={setForm} fieldClass={editorFieldClass} />
          </EditorCard>

          <EditorCard id="product-section-fitment" title="Vehicle fitment" subtitle="Which cars or bikes this fits.">
            <div className="mb-5">
              <span className={editorLabelClass}>Sold in</span>
              <div className="inline-flex rounded-lg border border-[#d4d4d8] bg-[#f4f4f5] p-0.5" role="radiogroup" aria-label="Sold in">
                {[
                  ["car", "Car store"],
                  ["bike", "Bike store"],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={form.segment === key}
                    onClick={() => setForm((f) => ({ ...f, segment: key }))}
                    className={`rounded-md px-4 py-1.5 text-[13px] font-medium transition ${
                      form.segment === key ? "bg-white text-[#303030] shadow-sm" : "text-[#616161] hover:text-[#303030]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p className={editorHelpClass}>Bike products show only in the app&apos;s bike store and only fit bikes.</p>
            </div>
            <TabVehicleFitment
              segment={form.segment}
              value={form.vehicleCompatibility}
              onChange={(vehicleCompatibility) => {
                const payload = buildVehicleCompatibilityPayload(vehicleCompatibility);
                setForm((f) => ({
                  ...f,
                  // Keep editor rows (incl. empty drafts + stable _rowId)
                  vehicleCompatibility,
                  isUniversal: payload.isUniversal,
                  compatibleCars: payload.compatibleCars,
                }));
              }}
            />
          </EditorCard>

          <EditorCard
            id="product-section-specifications"
            title="Specifications"
            subtitle="Shown as a table on the product page."
            actions={
              <button
                type="button"
                className="adm-btn adm-btn-sm"
                onClick={() =>
                  setForm((f) => ({ ...f, specifications: [...(f.specifications || []), { label: "", value: "" }] }))
                }
              >
                <Plus aria-hidden className="h-3.5 w-3.5" />
                Add row
              </button>
            }
          >
            {(form.specifications || []).length === 0 ? (
              <p className="py-2 text-sm text-[#616161]">No specifications yet, e.g. Material · ABS plastic.</p>
            ) : (
              <div className="space-y-2">
                <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_32px] gap-2 text-xs font-medium text-[#616161]">
                  <span>Name</span>
                  <span>Value</span>
                  <span />
                </div>
                {(form.specifications || []).map((spec, index) => (
                  <div
                    key={index}
                    className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_32px] gap-2"
                  >
                    <input
                      type="text"
                      placeholder="e.g. Weight"
                      aria-label={`Specification ${index + 1} name`}
                      value={spec.label}
                      onChange={(e) =>
                        setForm((f) => {
                          const specs = [...(f.specifications || [])];
                          specs[index] = { ...specs[index], label: e.target.value };
                          return { ...f, specifications: specs };
                        })
                      }
                      className={editorFieldClass}
                    />
                    <input
                      type="text"
                      placeholder="e.g. 300 g"
                      aria-label={`Specification ${index + 1} value`}
                      value={spec.value}
                      onChange={(e) =>
                        setForm((f) => {
                          const specs = [...(f.specifications || [])];
                          specs[index] = { ...specs[index], value: e.target.value };
                          return { ...f, specifications: specs };
                        })
                      }
                      className={editorFieldClass}
                    />
                    <button
                      type="button"
                      className="adm-icon-btn self-center"
                      aria-label={`Remove specification ${index + 1}`}
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          specifications: (f.specifications || []).filter((_, i) => i !== index),
                        }))
                      }
                    >
                      <Trash2 aria-hidden className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </EditorCard>

          <EditorCard id="product-section-addons" title="Recommended products, add-ons and features">
            <TabAddons form={form} setForm={setForm} fieldClass={editorFieldClass} excludeProductId={isEdit ? productId : ""} />
          </EditorCard>

          <EditorCard id="product-section-oncar" title="See it on your car" subtitle="Photos of this product fitted on a specific car.">
            <OnCarPreviewsEditor
              value={form.onCarPreviews}
              onChange={(rows) => setForm((f) => ({ ...f, onCarPreviews: rows }))}
              fieldClass={editorFieldClass}
            />
          </EditorCard>

          <EditorCard id="product-section-seo" title="Search engine listing" subtitle="How this product shows on Google.">
            <TabSEO form={form} updateFormData={updateFormData} previewUrl={previewUrl} staticCard />
          </EditorCard>
        </div>

        <aside className="min-w-0 space-y-5" aria-label="Product settings">
          <EditorCard title="Status">
            <select
              aria-label="Product status"
              value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              className={editorFieldClass}
            >
              {Object.entries(STATUS_META).map(([value, meta]) => (
                <option key={value} value={value}>
                  {meta.label}
                </option>
              ))}
            </select>
            <p className={editorHelpClass}>{statusMeta.help}</p>
          </EditorCard>

          <EditorCard title="Product organisation">
            <TabOrganisation form={form} setForm={setForm} categories={categories} />
          </EditorCard>

          <EditorCard title="Website placement" bodyClassName="divide-y divide-[#f1f1f1] py-1.5">
            <SwitchRow
              label="Best seller"
              help="Shows in Best Sellers on the home page."
              checked={Boolean(form.featured)}
              onChange={(v) => setForm((f) => ({ ...f, featured: v }))}
            />
            <SwitchRow
              label="Hot deal"
              help="Shows in Hot Deals on the home page."
              checked={Boolean(form.isDeal)}
              onChange={(v) => setForm((f) => ({ ...f, isDeal: v }))}
            />
            <SwitchRow
              label="New arrival"
              help="Marked as new for 30 days."
              checked={Boolean(form.newArrival)}
              onChange={(v) => setForm((f) => ({ ...f, newArrival: v }))}
            />
          </EditorCard>

          <EditorCard title="Checkout" bodyClassName="pt-1.5">
            <SwitchRow
              label="Cash on delivery"
              help={
                isBodyKitProduct(form)
                  ? "Body kits can't be sold on COD. Checkout offers JazzCash, Meezan or bank transfer."
                  : "Turn off for prepaid-only items."
              }
              checked={isBodyKitProduct(form) ? false : form.codEligible !== false && form.codEnabled !== false}
              disabled={isBodyKitProduct(form)}
              onChange={(v) => setForm((f) => ({ ...f, codEligible: v, codEnabled: v }))}
            />
            <div className="border-t border-[#f1f1f1] pt-3">
              <label htmlFor="p-advance" className={editorLabelClass}>
                Advance payment
              </label>
              <select
                id="p-advance"
                value={String(form.advancePercentRequired || 0)}
                onChange={(e) => setForm((f) => ({ ...f, advancePercentRequired: Number(e.target.value) || 0 }))}
                className={editorFieldClass}
              >
                <option value="0">None</option>
                <option value="25">At least 25% in advance</option>
                <option value="50">At least 50% in advance</option>
                <option value="75">At least 75% in advance</option>
                <option value="100">Full payment in advance</option>
              </select>
              <p className={editorHelpClass}>
                Paid before we dispatch. On cash on delivery orders the booking advance becomes this share or the usual
                booking amount, whichever is higher.
              </p>
            </div>
          </EditorCard>

          {isEdit && productId ? <ProductSalesPanel productId={productId} asideCardClass="adm-card p-4" /> : null}

          <TabSettings form={form} setForm={setForm} storeUrl={storeBase} displaySlug={displaySlug} />
        </aside>
      </div>

      <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#e3e3e3] pt-5">
        {isEdit ? (
          <button type="button" onClick={() => setDeleteOpen(true)} className="adm-btn adm-btn-critical">
            Delete product
          </button>
        ) : (
          <span />
        )}
        {saveButton}
      </div>

      {deleteOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" className="absolute inset-0 bg-black/40" aria-label="Close" onClick={() => setDeleteOpen(false)} />
          <div role="dialog" aria-modal="true" aria-labelledby="delete-product-title" className="adm-card relative z-10 w-full max-w-md p-6 shadow-xl">
            <h3 id="delete-product-title" className="text-base font-semibold text-[#303030]">
              Delete {form.name.trim() ? `“${form.name.trim()}”` : "this product"}?
            </h3>
            <p className="mt-2 text-sm text-[#616161]">It comes off the website straight away. This can&apos;t be undone.</p>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteOpen(false)} className="adm-btn">
                Cancel
              </button>
              <button type="button" disabled={deleting} onClick={handleDelete} className="adm-btn adm-btn-primary !border-red-600 !bg-red-600 hover:!bg-red-700">
                {deleting ? "Deleting…" : "Delete product"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
