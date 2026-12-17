"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { MyCarFitTag } from "@/components/store/MyCar";
import toast from "react-hot-toast";
import { useCart } from "@/context/CartContext";
import { resolveProductContentId, trackViewContent } from "@/lib/metaPixel";
import { ga4AddToCart, ga4ViewItem } from "@/lib/ga4";
import { CountdownTimer } from "./CountdownTimer";
import ProductVariations from "./ProductVariations";
import { StarDisplay } from "@/components/store/StarDisplay";
import { formatPrice } from "@/lib/currency";
import { altBelongsToProduct, imageBelongsToProduct } from "@/lib/productCardShape";
import { customerFacingAlt } from "@/lib/customerFacingAlt";
import { useStoreSettings } from "@/context/StoreSettingsContext";
import { WatermarkedImage } from "./WatermarkedImage";
import { buildProductSpecifics } from "@/lib/seo/buildProductSpecifics";
import { customerFitmentLabel } from "@/lib/fitmentLabels";
import { vehicleCompatibilityFromProduct } from "@/lib/vehicleCompatibility";
import { whatsappOrderUrl } from "@/lib/whatsappOrder";
import { ProductSpecificsPanel } from "./ProductSpecificsPanel";
import { SharedShopFacts } from "./SharedShopFacts";
import { normalizeProductImageWatermark } from "@/lib/productImageWatermark";
import { isBodyKitProduct, productAllowsCod } from "@/lib/codEligibility";
import { scrubPaymentClaims } from "@/lib/paymentCopy";
import { productIsBulkyForShipping } from "@/lib/bulkyShipping";
import { getShippingRate } from "@/lib/shippingFee";
import {
  bodyKitShopPaidFreightLine,
  codAdvanceAmountsLabel,
  lahoreEtaStatement,
  nonLahoreEtaStatement,
  prepaidDeliveryBoxLine,
  returnsPolicyCanonical,
  returnsTrustBadge,
  returnsWindowDays,
  standardDeliveryFeeShort,
} from "@/lib/storePolicyCopy";
/* ProductLiveView removed: simulated "N viewing now" fails C20 / trust audit. */
/* FakePurchaseToast removed 2026-11-11: fabricated "someone purchased" social proof. */
/* SEO overrides applied on the server (app/[slug]/page.jsx) and passed as props —
   keep gscAudit2026-10.mjs out of the client bundle. */
import { stripEmbeddedFaqHtml } from "@/lib/seo/stripEmbeddedFaqHtml";
import { scrubStaleProductBoilerplate } from "@/lib/scrubPolicyConflictCopy";
import {
  COMPARE_CHANGE_EVENT,
  COMPARE_KEY,
  LEGACY_COMPARE_CHANGE_EVENT,
  LEGACY_COMPARE_KEY,
  dispatchDualEvent,
  readJsonStorage,
  writeJsonStorage,
} from "@/lib/clientStorageKeys";
import { getWishlistLocal, toggleWishlistItem } from "@/lib/wishlistClient";
import { wholeText } from "@/lib/wholeText";
import { ProductPhotoStage } from "./ProductPhotoStage";

// Below-the-fold PDP chunks — ssr:true keeps fitment/related/review shells in HTML.
// Do not dynamic-import add-to-cart, variations, or pixel/tracking paths.
const ProductReviews = dynamic(() => import("./ProductReviews"), { ssr: true });
const RecommendedProductsQuickAdd = dynamic(
  () =>
    import("./RecommendedProductsQuickAdd").then((m) => ({
      default: m.RecommendedProductsQuickAdd,
    })),
  { ssr: true }
);
const VehicleCompatibilitySection = dynamic(
  () =>
    import("./VehicleCompatibilitySection").then((m) => ({
      default: m.VehicleCompatibilitySection,
    })),
  { ssr: true }
);
const RecentlyViewed = dynamic(() => import("./RecentlyViewed"), { ssr: false });
const RelatedProductsRail = dynamic(() => import("./RelatedProductsRail"), { ssr: true });
const OnCarPreviewButton = dynamic(
  () =>
    import("@/components/store/OnCarPreview").then((m) => ({
      default: m.OnCarPreviewButton,
    })),
  { ssr: true }
);

function getCompare() {
  const parsed = readJsonStorage(COMPARE_KEY, LEGACY_COMPARE_KEY);
  return Array.isArray(parsed) ? parsed : [];
}

function saveCompare(items) {
  writeJsonStorage(COMPARE_KEY, LEGACY_COMPARE_KEY, items);
  dispatchDualEvent(COMPARE_CHANGE_EVENT, LEGACY_COMPARE_CHANGE_EVENT);
}

const RETURNS_BADGE = returnsTrustBadge();
const DEFAULT_PRODUCT_PAGE_TRUST_BADGES = [
  { icon: "↩️", text: RETURNS_BADGE.text, subtext: RETURNS_BADGE.subtext, enabled: true },
  { icon: "🔒", text: "Secure Payment", subtext: "100% Secure Checkout", enabled: true },
  { icon: "🚚", text: "Fast Dispatch", subtext: "Quick Delivery", enabled: true },
];

function normalizeProductTrustBadges(arr) {
  if (!Array.isArray(arr) || arr.length === 0) return [];
  const iconFallback = ["🛡️", "↩️", "🔒", "🚚"];
  return arr.map((b, i) => {
    const d = DEFAULT_PRODUCT_PAGE_TRUST_BADGES[Math.min(i, DEFAULT_PRODUCT_PAGE_TRUST_BADGES.length - 1)];
    let text = String(b?.text ?? b?.title ?? "").trim();
    let subtext = String(b?.subtext ?? b?.description ?? "").trim();
    const blob = `${text} ${subtext}`;
    if (/\d+\s*day returns/i.test(blob) || /hassle[\s-]*free/i.test(blob)) {
      text = RETURNS_BADGE.text;
      subtext = RETURNS_BADGE.subtext;
    }
    const icon = String(b?.icon ?? "").trim() || iconFallback[i % iconFallback.length] || d.icon;
    return {
      icon,
      text: text || d.text,
      subtext,
      enabled: b?.enabled !== false,
    };
  });
}

function toPlain(html) {
  let s = String(html || "");
  for (let i = 0; i < 3; i++) {
    if (!/&(?:amp|lt|gt|quot|nbsp|#0*3[468]|#0*39|#x27);/i.test(s)) break;
    s = s
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#0*39;/g, "'")
      .replace(/&#x27;/gi, "'")
      .replace(/&nbsp;/gi, " ");
  }
  return s
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function truncatePlain(text, maxLen = 180) {
  const plain = String(text || "").trim();
  if (!plain || plain.length <= maxLen) return plain;
  // Prefer cutting at a sentence end so we never leave "A Rs 300/600/1,000…".
  const sentenceEnd = plain.slice(0, maxLen + 1).search(/[.!?](?:\s|$)/);
  if (sentenceEnd > 40 && sentenceEnd <= maxLen) {
    return plain.slice(0, sentenceEnd + 1).trim();
  }
  const cut = plain.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

/** Decode escaped HTML then strip scripts/handlers (server already sanitizes). */
function sanitizeClientHtml(html) {
  let raw = String(html || "");
  if (!raw) return "";
  // Import/legacy data often stores `&lt;p&gt;…` instead of real tags.
  for (let i = 0; i < 3; i++) {
    if (!/&(?:amp|lt|gt|quot|nbsp|#0*3[468]|#0*39|#x27);/i.test(raw)) break;
    raw = raw
      .replace(/&amp;/gi, "&")
      .replace(/&#0*38;/g, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&#0*60;/g, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&#0*62;/g, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#0*34;/g, '"')
      .replace(/&#0*39;/g, "'")
      .replace(/&#x27;/gi, "'")
      .replace(/&nbsp;/gi, " ");
  }
  return raw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/on\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
}

/** Opening a section closes the one above it: keep the tapped title where the finger is while that happens. */
function holdInPlace(el) {
  const top = el.getBoundingClientRect().top;
  const until = performance.now() + 420;
  const step = () => {
    const moved = el.getBoundingClientRect().top - top;
    if (Math.abs(moved) > 0.5) window.scrollBy({ top: moved, behavior: "instant" });
    if (performance.now() < until && el.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** True when the short text only repeats the product name. */
function sameWords(a, b) {
  const plain = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  return plain(a) === plain(b);
}

/** One line near the price: the first thing a buyer asks is "does it fit my car?" */
function FitLine({ product, carLinks }) {
  const cars = buildProductSpecifics(product, carLinks).fitment;
  if (!cars.length) return null;
  const label = customerFitmentLabel(vehicleCompatibilityFromProduct(product).fitmentType);
  return (
    <p className="pdp-fit">
      <strong>{label}</strong> {cars.slice(0, 2).join(" · ")}
      {cars.length > 2 ? " and more" : ""}
    </p>
  );
}

function AccordionSection({ id, title, icon, isOpen, onToggle, children, badge }) {
  return (
    <div style={{ borderBottom: "1px solid #E5E5E5" }}>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={(e) => {
          if (!isOpen) holdInPlace(e.currentTarget);
          onToggle(id);
        }}
        style={{
          width: "100%",
          padding: "18px 0",
          background: "none",
          border: "none",
          cursor: "pointer",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          textAlign: "left",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span
            style={{
              fontSize: 13,
              fontWeight: 700,
              color: "#111111",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}
          >
            {title}
          </span>
          {badge ? (
            <span
              style={{
                background: "#e6f7f5",
                color: "#D4AF37",
                fontSize: 11,
                fontWeight: 700,
                padding: "2px 8px",
                borderRadius: 99,
              }}
            >
              {badge}
            </span>
          ) : null}
        </div>
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#D4AF37"
          strokeWidth="2.5"
          strokeLinecap="round"
          style={{
            flexShrink: 0,
            transition: "transform 0.25s ease",
            transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
          }}
          aria-hidden
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {/* Always mount panel bodies (CSS-only collapse) so crawlers see description/specs/reviews. */}
      <div
        id={id ? `panel-${id}` : undefined}
        className="cc-fold"
        data-open={isOpen ? "" : undefined}
        aria-hidden={!isOpen}
        // inert: closed panels keep their links/buttons out of the tab order too
        // (aria-hidden alone left focusable content hidden from screen readers).
        inert={!isOpen}
      >
        <div className="cc-fold__in">
          <div style={{ paddingBottom: 24 }}>{children}</div>
        </div>
      </div>
    </div>
  );
}

function QtyStepper({ qty, setQty, className = "" }) {
  const button = "flex h-11 w-11 items-center justify-center bg-[#F8F8F8] text-lg text-[#111111] md:w-9";
  return (
    <div
      className={`flex shrink-0 items-center overflow-hidden rounded-md border border-[#E5E5E5] ${className}`}
      role="group"
      aria-label="Quantity"
    >
      <button type="button" aria-label="One less" className={button} onClick={() => setQty((q) => Math.max(1, q - 1))}>
        −
      </button>
      <span className="flex h-11 w-11 items-center justify-center border-x border-[#E5E5E5] text-[15px] font-bold text-[#111111]">
        {qty}
      </span>
      <button type="button" aria-label="One more" className={button} onClick={() => setQty((q) => q + 1)}>
        +
      </button>
    </div>
  );
}

export function ProductDetailMedico({
  product: initialProduct = null,
  relatedProducts = null,
  carLinks = null,
  /** Units sold in the last 30 days (real orders); shown from 3 up. */
  soldRecently = 0,
  /** Server-resolved SEO content override for this slug (from gscAudit maps). */
  contentOverride = null,
  /** Server-resolved H1 / display name for this slug. */
  displayName: displayNameProp = null,
}) {
  const { addItem } = useCart();
  const router = useRouter();
  const params = useParams();
  const slug = params?.slug ? String(params.slug) : "";

  const [product, setProduct] = useState(initialProduct);
  const [loading, setLoading] = useState(!initialProduct);
  const [related, setRelated] = useState(
    Array.isArray(relatedProducts) && relatedProducts.length ? relatedProducts : []
  );
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [qty, setQty] = useState(1);
  const [selectedOptions, setSelectedOptions] = useState({});
  const [matchedCombo, setMatchedCombo] = useState(null);
  const [selectedAddOns, setSelectedAddOns] = useState([]);
  const [openSection, setOpenSection] = useState(null); // all closed: a short page, details one tap away
  const [reviewCount, setReviewCount] = useState(0);
  const [reviewAverage, setReviewAverage] = useState(null);
  const [productBadges, setProductBadges] = useState(null);
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [isCompared, setIsCompared] = useState(false);
  const [deliveryInfo, setDeliveryInfo] = useState(null);
  const { productImageWatermark: rawWatermark } = useStoreSettings();
  const productImageWatermark = normalizeProductImageWatermark(rawWatermark);

  useEffect(() => {
    fetch("/api/store/shipping-banner")
      .then((r) => r.json())
      .then((data) => {
        if (data.success) setDeliveryInfo(data);
      })
      .catch(() => {});
  }, []);

  /** Land at the top of the PDP on a new visit (Back/Forward restore is handled by ScrollToTop).
   * useEffect (not useLayoutEffect): layout scroll before paint was adding ~100–300ms+ to LCP
   * element-render delay under CPU throttle. */
  useEffect(() => {
    if (typeof window === "undefined" || window.__ccRestoring) return;
    const html = document.documentElement;
    const prev = html.style.scrollBehavior;
    html.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);
    html.scrollTop = 0;
    document.body.scrollTop = 0;
    html.style.scrollBehavior = prev;
  }, [slug, product?.slug]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/settings")
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const s = data?.data || data;
        setProductBadges(s?.productBadges ?? null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!slug || initialProduct) return;
      setLoading(true);
      try {
        const res = await fetch(`/api/products/${encodeURIComponent(slug)}`);
        const json = await res.json();
        if (!cancelled) {
          if (json.success) {
            const p = json.product;
            setProduct(p);
          } else setProduct(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, initialProduct]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!product?.slug) return;

      if (Array.isArray(relatedProducts) && relatedProducts.length > 0) {
        if (!cancelled) {
          setRelated(
            relatedProducts.filter((p) => p.slug && p.slug !== product.slug).slice(0, 6)
          );
        }
        return;
      }

      const curated = Array.isArray(product?.recommendedProducts) ? product.recommendedProducts : [];
      if (curated.length) {
        if (!cancelled) {
          setRelated(curated.filter((p) => p.slug && p.slug !== product.slug).slice(0, 6));
        }
        return;
      }

      const catSlug = product?.categories?.[0]?.slug;
      try {
        const url = catSlug
          ? `/api/products?category=${encodeURIComponent(catSlug)}&limit=8`
          : `/api/products?limit=8&sort=newest`;
        const res = await fetch(url);
        const json = await res.json();
        if (cancelled || !json.success) return;
        setRelated(
          (json.products || [])
            .filter((p) => p.slug && p.slug !== product.slug)
            .slice(0, 6)
        );
      } catch {
        if (!cancelled) setRelated([]);
      }
    })();
    return () => {
      cancelled = true;
    };
    // Intentionally omit relatedProducts from deps — parent may pass a new [] each SSR pass.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.slug, product?.categories?.[0]?.slug]);

  useEffect(() => {
    // Stars/counts come only from /api/reviews (genuine filter) via ProductReviews —
    // never from product aggregates that may still include seed rows.
    setReviewCount(0);
    setReviewAverage(null);
    setSelectedIndex(0);
  }, [product?.id, product?._id, product?.slug]);

  useEffect(() => {
    const pid = product?._id ?? product?.id;
    if (pid == null) {
      setIsWishlisted(false);
      setIsCompared(false);
      return;
    }
    const wid = String(pid);
    setIsWishlisted(getWishlistLocal().some((item) => String(item.id) === wid));
    setIsCompared(getCompare().some((item) => String(item.id) === wid));
  }, [product?._id, product?.id]);



  const regularPrice = Number(product?.regularPrice ?? product?.compareAt ?? product?.pricing?.regularPrice ?? product?.price ?? 0);
  const salePrice = Number(product?.salePrice ?? product?.pricing?.salePrice ?? 0);
  const hasSale =
    Boolean(salePrice) &&
    salePrice > 0 &&
    salePrice < regularPrice &&
    product?.isOnSale !== false;
  const basePrice = hasSale ? salePrice : regularPrice;
  const countdownEndDate = product?.saleSchedule?.endDate || product?.pricing?.saleSchedule?.endDate || null;
  const scheduleEnabled = Boolean(product?.saleSchedule?.enabled || product?.pricing?.saleSchedule?.enabled);
  const salePct = hasSale && regularPrice > 0 ? Math.max(1, Math.round(((regularPrice - basePrice) / regularPrice) * 100)) : 0;
  const images = useMemo(() => {
    const altOverride = contentOverride?.imageAlt || "";
    const nameForAlt =
      altOverride || displayNameProp || String(product?.name || "");
    const mapped = (
      Array.isArray(product?.images)
        ? product.images
        : product?.image
          ? [product.image]
          : Array.isArray(product?.media?.images)
            ? product.media.images
            : []
    )
      .map((im) => {
        const url = typeof im === "string" ? im : im?.url || "";
        const masterUrl =
          typeof im === "string" ? "" : String(im?._masterUrl || im?.masterUrl || "").trim();
        const srcSet =
          typeof im === "string" ? "" : String(im?.srcSet || im?.srcset || "").trim();
        const isMain = typeof im === "string" ? false : Boolean(im?.isMain);
        const rawAlt = typeof im === "string" ? "" : String(im?.altText || im?.alt || "").trim();
        // TODO(remove-reconstructed-alt-belt): drop customerFacingAlt once DB alts are cleaned.
        const belted = customerFacingAlt(rawAlt, nameForAlt, isMain);
        const fixedRaw = altOverride
          ? altOverride
          : belted
            ? belted.replace(/\bButto\b/g, "Button")
            : "";
        const altText =
          fixedRaw && altBelongsToProduct(fixedRaw, { ...product, name: nameForAlt })
            ? fixedRaw
            : nameForAlt;
        return { url, masterUrl, srcSet, altText };
      })
      .filter((im) => Boolean(im.url));
    const owned = mapped.filter((im) => imageBelongsToProduct(im, product));
    // Soft fallback: never blank the gallery when media still exists in Mongo.
    return owned.length ? owned : mapped;
  }, [product, contentOverride, displayNameProp]);

  const productVideoUrl =
    String(product?.videoUrl || product?.media?.videoUrl || "").trim();
  const productVideoType = (() => {
    const declared = String(product?.videoType || product?.media?.videoType || "").toLowerCase();
    if (declared === "youtube" || declared === "mp4") return declared;
    if (!productVideoUrl) return "";
    if (/youtu\.?be/i.test(productVideoUrl)) return "youtube";
    if (/\.(mp4|webm|mov)(\?.*)?$/i.test(productVideoUrl)) return "mp4";
    return "";
  })();
  const hasVideo = Boolean(productVideoUrl && productVideoType);
  const productVideos = useMemo(() => {
    const rows = Array.isArray(product?.media?.videos) ? product.media.videos : [];
    const cleaned = rows
      .map((video) => ({
        url: String(video?.url || "").trim(),
        originalUrl: String(video?.originalUrl || "").trim(),
        thumbnail: String(video?.thumbnail || "").trim(),
        title: String(video?.title || "").trim(),
        isPrimary: Boolean(video?.isPrimary),
      }))
      .filter((video) => video.url);
    cleaned.sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
    return cleaned;
  }, [product?.media?.videos]);
  const galleryItems = useMemo(() => {
    const items = [];
    images.forEach((img) => {
      // SSR already rewrote url to an existing -1200/-800; do not prefer master
      // (that re-served multi-MB PNG/JPG masters in <img>).
      const displayUrl = img.url || img.masterUrl;
      items.push({
        type: "image",
        url: displayUrl,
        thumbnail: img.url || displayUrl,
        srcSet: img.srcSet || "",
        altText: img.altText || "",
      });
    });

    const legacyEmbedUrl =
      String(product?.video?.url || product?.videoUrl || product?.media?.find?.((m) => m?.type === "video")?.url || "").trim() ||
      productVideoUrl;
    const embedHasVideo = Boolean(
      legacyEmbedUrl &&
        (hasVideo ||
          /youtu\.?be/i.test(legacyEmbedUrl) ||
          /\.(mp4|webm|mov)(\?.*)?$/i.test(legacyEmbedUrl))
    );

    let pushedEmbedUrl = "";
    if (embedHasVideo && legacyEmbedUrl) {
      pushedEmbedUrl = legacyEmbedUrl;
      const yt =
        productVideoType === "youtube" || /youtu\.?be/i.test(legacyEmbedUrl)
          ? (legacyEmbedUrl.match(
              /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/i
            ) || [])[1] || ""
          : "";
      if (yt) {
        items.push({
          type: "youtube",
          url: legacyEmbedUrl,
          thumbnail: `https://img.youtube.com/vi/${yt}/0.jpg`,
          youTubeId: yt,
        });
      } else {
        items.push({
          type: "video",
          url: legacyEmbedUrl,
          thumbnail: images[0]?.url || "",
        });
      }
    }

    productVideos.forEach((video) => {
      if (pushedEmbedUrl && video.url === pushedEmbedUrl) return;
      items.push({
        type: "uploaded",
        url: video.url,
        originalUrl: video.originalUrl || "",
        thumbnail: video.thumbnail || images[0]?.url || "",
      });
    });

    return items;
  }, [images, product, productVideoUrl, productVideoType, hasVideo, productVideos]);

  useEffect(() => {
    setSelectedIndex((i) => {
      if (!galleryItems.length) return 0;
      return Math.min(Math.max(0, i), galleryItems.length - 1);
    });
  }, [galleryItems.length]);

  /** When a logo/option combo has its own image, jump the gallery to that photo (once per combo image). */
  const matchedComboImageKey = useMemo(() => {
    const raw =
      typeof matchedCombo?.image === "string"
        ? matchedCombo.image
        : matchedCombo?.image?.url
          ? String(matchedCombo.image.url)
          : "";
    return String(raw || "")
      .trim()
      .replace(/^https?:/i, "")
      .split("?")[0];
  }, [matchedCombo?.image]);

  useEffect(() => {
    if (!matchedComboImageKey || !galleryItems.length) return;
    const normalize = (u) =>
      String(u || "")
        .trim()
        .replace(/^https?:/i, "")
        .split("?")[0];
    const idx = galleryItems.findIndex(
      (item) => item?.type === "image" && normalize(item.url) === matchedComboImageKey
    );
    if (idx >= 0) setSelectedIndex(idx);
    // Do not depend on galleryItems identity — that reset the preview on every click.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchedComboImageKey, product?.slug]);

  const selectedItem = galleryItems[selectedIndex] ?? galleryItems[0] ?? null;
  /** The big photo; ProductPhotoStage draws the neighbours with it too, so a swiped-in photo is already loaded. */
  const renderPhoto = (item) => (
    <WatermarkedImage
      src={item.url}
      alt={item.altText || product?.name}
      watermark={productImageWatermark}
      className="h-full w-full"
      // src=-800 fallback; srcset 800/1200 for retina/desktop sharpness.
      // Phones: "300px" deliberately caps the pick at -800 for screens up to
      // ~2.6x (800/300). With "100vw" real phones (412px × 2.6–3) took -1200
      // (~190 KB) and mobile LCP was 5.6 s on Slow 4G (10 Dec 2026 audit).
      // The image still fills the width; 800px on a 412px slot stays sharp.
      width={800}
      crop="limit"
      widths={[800, 1200]}
      srcSet={item.srcSet || undefined}
      responsive
      sizes="(max-width: 767px) 300px, 560px"
      allowMasterFallback
      loading={selectedIndex === 0 && item === selectedItem ? "eager" : "lazy"}
      fetchPriority={selectedIndex === 0 && item === selectedItem ? "high" : "low"}
      decoding={selectedIndex === 0 ? "sync" : "async"}
      imgStyle={{
        width: "100%",
        height: "100%",
        aspectRatio: "1 / 1",
        objectFit: "contain",
        objectPosition: "center",
        background: "#FFFFFF",
      }}
    />
  );

  const simpleVariations = Array.isArray(product?.simpleVariations) ? product.simpleVariations : [];
  const variationCombinations = Array.isArray(product?.variationCombinations) ? product.variationCombinations : [];
  const enabledVariationAxes = simpleVariations.filter((v) => v.enabled && v.tags?.length > 0);
  const hasVariationCombinations = variationCombinations.length > 0;
  /** Storefront uses combination rows for stock when options + combo matrix exist; otherwise catalog/base quantity. */
  const usesCombinationStock = enabledVariationAxes.length > 0 && hasVariationCombinations;
  const baseStock = Number(product?.inventory?.quantity) || Number(product?.stock) || 0;

  const variationState = useMemo(() => {
    const tracksStock =
      product?.inventory?.trackInventory !== false && product?.trackInventory !== false;
    const backorderOk = product?.inventory?.allowBackorder === true;
    const productStock = Number(product?.inventory?.quantity ?? product?.stock ?? 0);

    const enabledVars = (product?.simpleVariations || []).filter((v) => v.enabled && v.tags?.length > 0);
    const choiceVars = enabledVars.filter((v) => (v.tags || []).length > 1);
    const hasCustomerChoices = choiceVars.length > 0;

    const hasVariations =
      enabledVars.length > 0 ||
      (Array.isArray(product?.variationTypes) && product.variationTypes.length > 0);

    const allSelected = hasVariations ? enabledVars.every((v) => selectedOptions?.[v.name]) : true;

    const matched =
      hasVariations && allSelected
        ? matchedCombo ??
          (product?.variationCombinations || []).find((combo) =>
            (combo.options || []).every((opt) => selectedOptions?.[opt.name] === opt.value)
          )
        : null;

    let stockStatus = "in_stock";
    let stockText = "In Stock";
    let stockColor = "#15803d"; // 5.0:1 on white (#16a34a was 3.3:1)
    let btnLabel = "Add to Cart";
    let btnDisabled = false;
    let btnBg = "#111111";

    const markOutOfStock = () => {
      if (backorderOk) {
        stockStatus = "backorder";
        stockText = "Available on backorder";
        stockColor = "#b45309";
        btnLabel = "Add to Cart";
        btnDisabled = false;
        btnBg = "#111111";
        return;
      }
      stockStatus = "out";
      stockText = "Out of Stock";
      stockColor = "#dc2626";
      btnLabel = "Out of Stock";
      btnDisabled = true;
      btnBg = "#9CA3AF";
    };

    if (hasCustomerChoices && !choiceVars.every((v) => selectedOptions?.[v.name])) {
      stockStatus = "select_options";
      stockText = "Select options";
      stockColor = "#6b7280";
      btnLabel = "Select options";
      btnDisabled = false;
      btnBg = "#111111";
    } else if (matched) {
      if (product?.sharedFittingInventory === true) {
        if (product?.inStock === false || (tracksStock && productStock <= 0)) {
          markOutOfStock();
        }
      } else if (Number(matched.stock) <= 0) {
        markOutOfStock();
      }
    } else if (hasVariations && allSelected && (product?.variationCombinations || []).length > 0) {
      markOutOfStock();
    } else if (hasVariations && allSelected) {
      if (product?.inStock === false || (tracksStock && productStock <= 0)) {
        markOutOfStock();
      }
    } else if (!hasVariations) {
      if (product?.inStock === false || (tracksStock && productStock <= 0)) {
        markOutOfStock();
      }
    }

    // Honest scarcity: real tracked stock at or under the admin low-stock threshold (default 5).
    if (stockStatus === "in_stock") {
      const left =
        matched && product?.sharedFittingInventory !== true
          ? Number(matched.stock)
          : tracksStock
            ? productStock
            : NaN;
      const threshold = Number(product?.inventory?.lowStockThreshold) || 5;
      if (Number.isFinite(left) && left > 0 && left <= threshold) {
        stockText = `Only ${left} left in stock`;
        stockColor = "#c2410c";
      }
    }

    return {
      hasVariations,
      allSelected,
      matched,
      stockStatus,
      stockText,
      stockColor,
      btnLabel,
      btnDisabled,
      btnBg,
      canAddToCart: !btnDisabled,
      inStock: stockStatus === "in_stock" || stockStatus === "backorder",
    };
  }, [product, selectedOptions, matchedCombo]);

  const {
    hasVariations: hasProductVariations,
    allSelected: allVariationsSelected,
    matched: matchedVariation,
    stockStatus,
    stockText,
    stockColor,
    btnLabel,
    btnDisabled,
    btnBg,
    canAddToCart,
    inStock,
  } = variationState;

  const matchedForPrice = matchedCombo || matchedVariation;
  const displayPrice = Number.isFinite(Number(matchedForPrice?.price))
    ? Number(matchedForPrice.price)
    : Number(product?.price || basePrice || 0);
  /** Combo compare-at when set — multipack "was" price must follow the selected pack. */
  const displayRegularPrice = (() => {
    const fromCombo = Number(matchedForPrice?.compareAtPrice);
    if (Number.isFinite(fromCombo) && fromCombo > 0) return fromCombo;
    return regularPrice;
  })();
  const displayHasSale =
    displayPrice > 0 &&
    displayRegularPrice > displayPrice &&
    product?.isOnSale !== false;
  const displaySalePct = displayHasSale
    ? Math.max(1, Math.round(((displayRegularPrice - displayPrice) / displayRegularPrice) * 100))
    : 0;
  const availableStock = usesCombinationStock
    ? (matchedCombo || matchedVariation) != null &&
      Number.isFinite(Number((matchedCombo || matchedVariation)?.stock))
      ? Number((matchedCombo || matchedVariation).stock)
      : null
    : baseStock;
  const quantityForDisplay = usesCombinationStock ? availableStock : baseStock;

  /**
   * Meta Pixel ViewContent + GA4 view_item — once per product view. The default option is
   * auto-selected right after mount and changes displayPrice, so wait for the price to settle
   * instead of sending one event per price (that double-counted every view).
   */
  const viewTrackedRef = useRef("");
  useEffect(() => {
    if (!product) return undefined;
    const contentId = resolveProductContentId(product);
    const key = String(product._id || product.id || contentId || "");
    if (!key || viewTrackedRef.current === key) return undefined;
    const timer = window.setTimeout(() => {
      viewTrackedRef.current = key;
      if (contentId) {
        trackViewContent({
          contentIds: [contentId],
          value: displayPrice,
        });
      }
      ga4ViewItem(product, displayPrice);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [
    product?._id,
    product?.id,
    product?.articleNo,
    product?.sku,
    displayPrice,
  ]);

  const addOnTotal = selectedAddOns.reduce((sum, a) => sum + (Number(a.price) || 0), 0);
  const finalUnitPrice = displayPrice + addOnTotal;

  const handleVariationChange = useCallback((selected, combo) => {
    setSelectedOptions(selected || {});
    setMatchedCombo(combo || null);
  }, []);

  function addToCart({ openCart = true } = {}) {
    if (!product) return false;
    if (!canAddToCart) {
      if (hasProductVariations && !allVariationsSelected) {
        toast.error("Please select all options first.");
      } else {
        toast.error("This product is currently out of stock.");
      }
      return false;
    }
    const enabledVars = (product.simpleVariations || []).filter((v) => v.enabled && v.tags?.length > 0);
    if (hasProductVariations && !allVariationsSelected) {
      const missing = enabledVars.filter((v) => !selectedOptions[v.name]).map((v) => v.name);
      toast.error(`Please select: ${missing.join(", ")}`);
      return false;
    }
    if (hasProductVariations && variationCombinations.length > 0 && !matchedVariation) {
      toast.error("Please select all options first.");
      return false;
    }

    const combo = matchedCombo || matchedVariation || null;
    const optionEntries = hasProductVariations
      ? Object.entries(selectedOptions).map(([name, value]) => ({ name, value: String(value) }))
      : [];
    const variationLabel = optionEntries.map(({ name, value }) => `${name}: ${value}`).join(", ");
    const comboImage =
      typeof combo?.image === "string"
        ? combo.image
        : combo?.image?.url
          ? String(combo.image.url)
          : "";

    addItem({
      productId: product.id || product._id,
      slug: product.slug,
      name: product.name,
      image:
        comboImage ||
        (selectedItem?.type === "image" ? selectedItem.url : images[0]?.url || ""),
      unitPrice: finalUnitPrice,
      price: finalUnitPrice,
      quantity: qty,
      articleNo: product.articleNo || "",
      sku: combo?.sku || product.sku || "",
      categoryIds: (product.categories || [])
        .map((c) => String(c?._id || c?.id || c || "").trim())
        .filter(Boolean),
      variationLabel,
      selectedOptions: optionEntries.length ? optionEntries : null,
      // Keep both shapes so checkout can resolve price/stock even if combo state lagged.
      matchedCombination: combo
        ? {
            ...combo,
            options:
              Array.isArray(combo.options) && combo.options.length
                ? combo.options
                : optionEntries,
          }
        : optionEntries.length
          ? { options: optionEntries }
          : null,
      selectedVariation: optionEntries.length
        ? {
            label: variationLabel,
            choices: optionEntries.map(({ name, value }) => ({
              variationName: name,
              optionValue: value,
            })),
          }
        : null,
      simpleVariations: product.simpleVariations || [],
      variationCombinations: product.variationCombinations || [],
      codEnabled: productAllowsCod(product),
      isBulky: productIsBulkyForShipping(product),
      advancePercentRequired: Math.min(
        100,
        Math.max(0, Number(product.advancePercentRequired) || 0)
      ),
      openCart,
    });
    ga4AddToCart(product, { quantity: qty, price: finalUnitPrice });
    return true;
  }
  function handleAddToCart() {
    addToCart();
  }

  function handleBuyNow() {
    if (!canAddToCart) return;
    const added = addToCart({ openCart: false });
    if (!added) return;
    router.push("/checkout");
  }

  if (loading) {
    return <div className="mx-auto max-w-7xl px-4 py-12"><div className="h-80 animate-pulse rounded bg-[#F8F8F8]" /></div>;
  }

  if (!product) {
    return <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-[#888888]">Product not found.</div>;
  }

  const productId = product._id ?? product.id;
  const primaryImageUrl = images[0]?.url || "";

  async function toggleWishlist() {
    if (productId == null) return;
    const wid = String(productId);
    const existed = getWishlistLocal().some((item) => String(item.id) === wid);
    setIsWishlisted(!existed); // the heart fills at once; the saved list below has the last word
    const next = await toggleWishlistItem({
      id: wid,
      productId: wid,
      name: product.name,
      slug: product.slug,
      price: Number(displayPrice) || 0,
      image: primaryImageUrl,
    });
    setIsWishlisted(next.some((item) => String(item.id) === wid));
    if (existed) toast.success("Removed from wishlist"); // adding is shown by the heart itself
  }

  function toggleCompare() {
    if (productId == null) return;
    const wid = String(productId);
    const compare = getCompare();
    const exists = compare.some((item) => String(item.id) === wid);
    if (exists) {
      const updated = compare.filter((item) => String(item.id) !== wid);
      saveCompare(updated);
      setIsCompared(false);
      toast.success("Removed from compare");
    } else {
      if (compare.length >= 4) {
        toast.error("You can compare up to 4 products only");
        return;
      }
      const updated = [
        ...compare,
        {
          id: wid,
          name: product.name,
          slug: product.slug,
          price: Number(displayPrice) || 0,
          image: primaryImageUrl,
          inStock: Boolean(inStock),
          specifications: Array.isArray(product.specifications) ? product.specifications : [],
        },
      ];
      saveCompare(updated);
      setIsCompared(true);
      toast.success("Added to compare!");
    }
  }

  const displayName = displayNameProp || product?.name;
  const rawDescription = contentOverride?.descriptionHtml
    ? contentOverride.descriptionHtml
    : product.descriptionHtml || product.longDescription || product.description || "";
  // Always strip embedded FAQ blocks — FaqSection renders the canonical FAQ below.
  // Some DB descriptions embed the block twice; page-level strip alone left the second.
  const fixedDescription = scrubPaymentClaims(
    stripEmbeddedFaqHtml(
      scrubStaleProductBoilerplate(String(rawDescription || "").replace(/\bButto\b/g, "Button"))
    ),
    productAllowsCod(product)
  );
  const appended = contentOverride?.appendDescription
    ? `${fixedDescription}<p>${contentOverride.appendDescription}</p>`
    : fixedDescription;
  const withCare = contentOverride?.careHtml
    ? `${appended}${contentOverride.careHtml}`
    : appended;
  const descriptionHtml = sanitizeClientHtml(stripEmbeddedFaqHtml(withCare));
  const descriptionPlain = toPlain(
    contentOverride?.shortDescription || product.shortDescription
  );
  const shortDesc =
    truncatePlain(
      scrubStaleProductBoilerplate(
        wholeText(toPlain(contentOverride?.shortDescription || product?.shortDescription))
      ),
      600
    ) || "Quality product with refined finish and modern design.";
  const featureBullets = Array.isArray(contentOverride?.features)
    ? contentOverride.features
    : null;

  const shipRate = getShippingRate(product);
  const deliveryFeeText = productIsBulkyForShipping(product)
    ? `Delivery Rs. ${shipRate.toLocaleString("en-PK")} (bulky item)`
    : isBodyKitProduct(product)
      ? bodyKitShopPaidFreightLine()
      : deliveryInfo?.deliveryFeeText ||
        deliveryInfo?.freeShippingText ||
        `Delivery Rs. ${shipRate.toLocaleString("en-PK")}`;
  const lahoreEtaLine = lahoreEtaStatement();
  const otherCitiesEtaLine =
    deliveryInfo?.otherAreas?.copy || nonLahoreEtaStatement();

  return (
    <>
    {/* Prepaid-only items (body kits): the site-wide COD booking band is hidden via CSS :has(). */}
    <div className="bg-[#FFFFFF] pb-8 md:pb-12" data-prepaid-product={productAllowsCod(product) ? undefined : "1"}>
      <style>{`
        @keyframes productViewerPulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
        @keyframes slideInLeft {
          from { transform: translateX(-100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
      `}</style>
      <div data-pdp-crumb className="bg-[#F8F8F8] py-3 border-b border-[#E5E5E5]">
        <div className="mx-auto max-w-7xl px-4 text-sm text-[#666666] leading-snug break-words">
          <Link href="/">Home</Link> / <span>{displayName}</span>
        </div>
      </div>

      <div className="mx-auto mt-0 max-w-7xl px-4 md:mt-8">
        <div
          className="product-detail-grid grid items-start gap-3 md:gap-8 lg:grid-cols-[minmax(280px,560px)_minmax(0,1fr)] lg:gap-10"
          style={{ alignItems: "flex-start" }}
        >
          <div className="product-images-col min-w-0 -mx-4 w-[calc(100%+2rem)] max-w-none md:mx-0 md:w-auto md:max-w-[560px]">
            <div
              data-pdp-gallery
              className="product-main-viewer aspect-square w-full max-h-none overflow-hidden rounded-none border-0 border-b border-[#E5E5E5] bg-[#F8F8F8] md:rounded-lg md:border md:border-[#E5E5E5]"
              style={{ width: "100%", minHeight: "min(100vw, 420px)" }}
            >
              <ProductPhotoStage items={galleryItems} index={selectedIndex} onSelect={setSelectedIndex} renderPhoto={renderPhoto}>
              {!selectedItem ? (
                <div
                  className="flex h-full min-h-[220px] flex-col items-center justify-center gap-2 px-6 text-center"
                  role="img"
                  aria-label={`${product?.name || "Product"} — photo not available yet`}
                >
                  <span className="text-sm font-medium text-[#555555]">Photo coming soon</span>
                  <span className="max-w-[16rem] text-xs leading-snug text-[#888888]">
                    No photo on file for this item yet. Other products below are not this part.
                  </span>
                </div>
              ) : selectedItem.type === "youtube" && selectedItem.youTubeId ? (
                <div className="relative h-full w-full overflow-hidden rounded bg-black">
                  <iframe
                    src={`https://www.youtube.com/embed/${selectedItem.youTubeId}?rel=0`}
                    title={`${product?.name || "Product"} video`}
                    loading="lazy"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="absolute inset-0 h-full w-full"
                  />
                </div>
              ) : selectedItem.type === "uploaded" ? (
                <video
                  key={selectedItem.url}
                  controls
                  preload="metadata"
                  poster={selectedItem.thumbnail || ""}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                    background: "#000",
                  }}
                >
                  <source src={selectedItem.url} type="video/webm" />
                  {selectedItem.originalUrl ? <source src={selectedItem.originalUrl} type="video/mp4" /> : null}
                  Your browser does not support video playback.
                </video>
              ) : selectedItem.type === "video" ? (
                <video
                  key={selectedItem.url}
                  src={selectedItem.url}
                  controls
                  preload="metadata"
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                    background: "#000",
                  }}
                />
              ) : (
                renderPhoto(selectedItem)
              )}
              </ProductPhotoStage>
            </div>
            <div className="product-thumbs-rail px-4 md:px-0">
              {galleryItems.map((item, index) => (
                <button
                  key={`${item.type}-${item.url}-${index}`}
                  type="button"
                  onClick={() => setSelectedIndex(index)}
                  aria-label={item.type === "image" ? `Image ${index + 1}` : "Product video"}
                  className="product-thumb-btn transition"
                  style={{
                    width: 56,
                    height: 56,
                    flexShrink: 0,
                    borderRadius: 4,
                    overflow: "hidden",
                    border: "2px solid",
                    borderColor: selectedIndex === index ? "#111111" : "#E5E5E5",
                    cursor: "pointer",
                    position: "relative",
                    background: "#F8F8F8",
                    padding: 0,
                  }}
                >
                  {item.type === "image" ? (
                    <WatermarkedImage
                      src={item.thumbnail || item.url}
                      alt={item.altText || `${product.name} ${index + 1}`}
                      watermark={null}
                      optimize
                      width={112}
                      crop="fill"
                      responsive={false}
                      loading="lazy"
                      fetchPriority="low"
                      decoding="async"
                      imgStyle={{
                        width: "100%",
                        height: "100%",
                        objectFit: "contain",
                        display: "block",
                      }}
                    />
                  ) : (
                    <>
                      {item.thumbnail ? (
                        <WatermarkedImage
                          src={item.thumbnail}
                          alt={item.title || displayName || product.name || "Product video"}
                          watermark={null}
                          optimize
                          width={112}
                          crop="fill"
                          responsive={false}
                          loading="lazy"
                          fetchPriority="low"
                          decoding="async"
                          imgStyle={{
                            width: "100%",
                            height: "100%",
                            objectFit: "contain",
                            display: "block",
                          }}
                        />
                      ) : (
                        <div
                          style={{
                            width: "100%",
                            height: "100%",
                            background: "#111111",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        />
                      )}
                      <div
                        style={{
                          position: "absolute",
                          inset: 0,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          background: "rgba(0,0,0,0.4)",
                        }}
                      >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="#FFFFFF" aria-hidden>
                          <polygon points="5,3 19,12 5,21" />
                        </svg>
                      </div>
                    </>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="product-info-col min-w-0 space-y-4">
            <h1
              style={{
                fontFamily: "var(--font-heading)",
                fontSize: "clamp(18px, 2.5vw, 22px)",
                fontWeight: 600,
                color: "#1a1a1a",
                lineHeight: 1.3,
                letterSpacing: "-0.01em",
                margin: "0 0 8px",
                textTransform: "none",
              }}
            >
              {displayName}
            </h1>
            {reviewCount > 0 ? (
              <p style={{ fontSize: 13, color: "#6B7280", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, margin: 0 }}>
                <StarDisplay rating={reviewAverage ?? 0} size={15} />
                <span>
                  ({reviewCount} customer {reviewCount === 1 ? "review" : "reviews"})
                </span>
              </p>
            ) : null}
            <div className="flex flex-wrap items-center gap-3" style={{ margin: "8px 0" }}>
              {displayHasSale ? (
                <>
                  <span
                    className="price pdp-price"
                    style={{
                      fontFamily: "Arial, Helvetica, sans-serif",
                      fontSize: 26,
                      fontWeight: 700,
                      color: "#111111",
                      lineHeight: 1.2,
                    }}
                  >
                    {formatPrice(displayPrice)}
                  </span>
                  <span
                    className="price pdp-price-was"
                    style={{
                      fontFamily: "Arial, Helvetica, sans-serif",
                      fontSize: 18,
                      fontWeight: 700,
                      color: "#666666",
                      textDecoration: "line-through",
                      lineHeight: 1.2,
                    }}
                  >
                    {formatPrice(displayRegularPrice)}
                  </span>
                </>
              ) : (
                <span
                  className="price pdp-price"
                  style={{
                    fontFamily: "Arial, Helvetica, sans-serif",
                    fontSize: 26,
                    fontWeight: 700,
                    color: "#111111",
                    lineHeight: 1.2,
                  }}
                >
                  {formatPrice(displayPrice)}
                </span>
              )}
              {displayHasSale ? (
                <span className="rounded bg-red-700 px-2 py-1 text-xs font-semibold text-white">
                  -{displaySalePct}%
                </span>
              ) : null}
            </div>
            {sameWords(shortDesc, displayName || product?.name) ? null : (
              <p style={{ fontSize: 14, color: "#555555", lineHeight: 1.6, margin: "10px 0 12px" }}>{shortDesc}</p>
            )}
            {contentOverride?.introHtml ? (
              <div
                className="product-seo-intro prose prose-neutral max-w-none"
                style={{ fontSize: 14, color: "#555555", lineHeight: 1.7, margin: "0 0 16px" }}
                dangerouslySetInnerHTML={{
                  __html: sanitizeClientHtml(contentOverride.introHtml),
                }}
              />
            ) : null}
            {featureBullets?.length ? (
              <ul style={{ margin: "0 0 16px", paddingLeft: 18, fontSize: 14, color: "#555555", lineHeight: 1.7 }}>
                {featureBullets.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : null}

            {scheduleEnabled && countdownEndDate ? (
              <div className="rounded border border-[#E5E5E5] p-3">
                <p className="mb-2 text-sm font-semibold text-red-600">Hurry Up! Deals End In:</p>
                <CountdownTimer endDate={countdownEndDate} />
              </div>
            ) : null}

            <p
              style={{
                fontSize: 13,
                color: "#666666",
                margin: "8px 0",
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              Availability:
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  color: stockColor,
                  fontWeight: 600,
                }}
              >
                {stockStatus !== "select" ? (
                  <span
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: "50%",
                      background: stockColor,
                      display: "inline-block",
                    }}
                  />
                ) : null}
                {stockText}
              </span>
            </p>
            <FitLine product={product} carLinks={carLinks || []} />
            <MyCarFitTag productSlug={product?.slug} />
            {Number(soldRecently) >= 3 ? (
              <p style={{ margin: "0 0 8px", fontSize: 13, fontWeight: 600, color: "#9a3412" }}>
                🔥 {Number(soldRecently)} sold in the last 30 days
              </p>
            ) : null}


            <ProductVariations
              key={String(product?.id || product?._id || product?.slug || "pdp")}
              simpleVariations={simpleVariations}
              variationCombinations={variationCombinations}
              basePrice={basePrice}
              onVariationChange={handleVariationChange}
            />
            {(() => {
              const pcsRaw =
                selectedOptions?.Pcs ||
                selectedOptions?.pcs ||
                selectedOptions?.Pieces ||
                selectedOptions?.pieces;
              const pcs = Number(String(pcsRaw || "").replace(/[^\d]/g, ""));
              if (!Number.isFinite(pcs) || pcs < 1) return null;
              const missingSpecs =
                !Array.isArray(product?.specifications) || product.specifications.length === 0;
              return (
                <div
                  className="mb-3 rounded-lg border border-[#E8E8E8] bg-[#FAFAFA] px-3 py-2.5 text-[13px] leading-snug text-[#374151]"
                  data-variant-pack-note
                >
                  <p style={{ margin: 0 }}>
                    <strong>Selected pack:</strong> {pcs} piece{pcs === 1 ? "" : "s"}
                    {matchedCombo?.price != null
                      ? ` · ${formatPrice(matchedCombo.price)}`
                      : ""}
                    {usesCombinationStock && matchedCombo
                      ? ` · ${Number(matchedCombo.stock) > 0 ? "In stock" : "Out of stock"}`
                      : ""}
                  </p>
                  <p style={{ margin: "6px 0 0" }}>
                    Package contents for this option are the {pcs} light module
                    {pcs === 1 ? "" : "s"} shown in the Pcs selector
                    {product?.isUniversal || product?.vehicleCompatibility?.fitmentType === "universal"
                      ? ". Listed as universal-fit — confirm space and power on your car before ordering."
                      : ". Confirm vehicle fitment on this page before ordering."}
                  </p>
                  {missingSpecs ? (
                    <p style={{ margin: "6px 0 0", color: "#6B7280" }}>
                      Connection type, exact dimensions, and wiring details are not listed yet —
                      WhatsApp us with your car model if you need them before you buy.
                    </p>
                  ) : null}
                </div>
              );
            })()}

            {(product?.addOns || []).length ? (
              <div>
                <p className="mb-2 text-sm font-semibold text-[#111111]">Add-ons:</p>
                <div className="space-y-2">
                  {(product.addOns || []).map((addon, idx) => {
                    const checked = selectedAddOns.some((a) => a.name === addon.name);
                    return (
                      <label key={`${addon.name}-${idx}`} className="flex items-center justify-between rounded border border-[#E5E5E5] bg-[#FFFFFF] p-3 text-sm">
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setSelectedAddOns((prev) =>
                                e.target.checked ? [...prev, addon] : prev.filter((a) => a.name !== addon.name)
                              )
                            }
                          />
                          {addon.name}
                        </span>
                        <span className="font-medium text-[var(--primary)]">
                          +<span className="price">{formatPrice(addon.price)}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
                <p className="mt-2 text-sm font-semibold text-[#111111]">
                  Total: <span className="price">{formatPrice(finalUnitPrice)}</span>
                </p>
              </div>
            ) : null}

            {!productAllowsCod(product) ? (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                {prepaidDeliveryBoxLine()}{" "}
                <Link href="/cash-on-delivery" className="font-semibold underline underline-offset-2">
                  How payment works
                </Link>
              </p>
            ) : Number(product?.advancePercentRequired) > 0 ? (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Pay at least <strong>{Math.round(Number(product.advancePercentRequired))}%</strong> advance
                required for this product (remaining on delivery with COD).
              </p>
            ) : null}

            {product?.customSizing?.enabled ? (
              <details className="rounded border border-[#E5E5E5] p-3">
                <summary className="cursor-pointer text-sm font-semibold text-[#111111]">{product.customSizing.title || "Custom Measurements"}</summary>
                <div className="mt-3 space-y-2">
                  <p className="text-xs text-[#707070]">{product.customSizing.description}</p>
                  {(product.customSizing.fields || []).map((f, i) => (
                    <div key={`${f.fieldName}-${i}`}>
                      <label className="mb-1 block text-xs font-medium text-[#B0B0B0]">{f.label}</label>
                      <input className="w-full rounded border border-[#E5E5E5] px-3 py-2 text-sm" placeholder={f.placeholder || "Enter value"} />
                    </div>
                  ))}
                </div>
              </details>
            ) : null}

            {/* Phones: quantity sits in the page; the fixed buy bar holds the price and buttons. */}
            <div className="pdp-qty-phone items-center gap-3 text-sm text-[#374151]">
              Quantity
              <QtyStepper qty={qty} setQty={setQty} />
            </div>

            <div className="pdp-purchase-actions">
            <div
              className="pdp-cta-row"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                margin: "12px 0",
              }}
            >
              <QtyStepper qty={qty} setQty={setQty} className="pdp-qty" />
              <span className="pdp-bar-price" aria-hidden="true">
                {formatPrice(displayPrice)}
                {displayHasSale ? <s>{formatPrice(displayRegularPrice)}</s> : null}
              </span>

              <button
                type="button"
                onClick={handleAddToCart}
                disabled={btnDisabled}
                className="pdp-add-btn"
                style={{
                  flex: 1,
                  height: 52,
                  background: canAddToCart
                    ? "linear-gradient(135deg, #111111 0%, #333333 100%)"
                    : "#D1D5DB",
                  color: "#FFFFFF",
                  border: "none",
                  borderRadius: 8,
                  fontSize: 14,
                  fontWeight: 700,
                  letterSpacing: 0,
                  textTransform: "none",
                  cursor: canAddToCart ? "pointer" : "not-allowed",
                  transition: "all 0.25s ease",
                  boxShadow: canAddToCart ? "0 4px 15px rgba(0,0,0,0.2)" : "none",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                }}
                onMouseEnter={(e) => {
                  if (canAddToCart) {
                    e.currentTarget.style.background = "linear-gradient(135deg, #000000 0%, #222222 100%)";
                    e.currentTarget.style.boxShadow = "0 6px 20px rgba(0,0,0,0.3)";
                    e.currentTarget.style.transform = "translateY(-1px)";
                  }
                }}
                onMouseLeave={(e) => {
                  if (canAddToCart) {
                    e.currentTarget.style.background = "linear-gradient(135deg, #111111 0%, #333333 100%)";
                    e.currentTarget.style.boxShadow = "0 4px 15px rgba(0,0,0,0.2)";
                    e.currentTarget.style.transform = "translateY(0)";
                  }
                }}
              >
                {canAddToCart ? (
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                  >
                    <circle cx="9" cy="21" r="1" />
                    <circle cx="20" cy="21" r="1" />
                    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                  </svg>
                ) : null}
                {btnLabel}
              </button>
            </div>

            <button
              type="button"
              onClick={handleBuyNow}
              disabled={btnDisabled}
              className="pdp-buy-btn"
              style={{
                width: "100%",
                height: 52,
                marginTop: 10,
                background: canAddToCart ? "#C41E1E" : "#D1D5DB",
                color: "#FFFFFF",
                border: "none",
                borderRadius: 8,
                fontSize: 14,
                fontWeight: 700,
                letterSpacing: 0,
                textTransform: "none",
                cursor: canAddToCart ? "pointer" : "not-allowed",
                transition: "all 0.25s ease",
                boxShadow: canAddToCart ? "0 4px 15px rgba(0,0,0,0.15)" : "none",
              }}
              onMouseEnter={(e) => {
                if (canAddToCart) e.currentTarget.style.background = "#A01818";
              }}
              onMouseLeave={(e) => {
                if (canAddToCart) e.currentTarget.style.background = "#C41E1E";
              }}
            >
              Buy now
            </button>

            </div>

            <a
              className="pdp-wa"
              href={whatsappOrderUrl({ name: displayName || product?.name, slug: product?.slug, price: displayPrice, qty, options: selectedOptions })}
              target="_blank"
              rel="noopener noreferrer"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.200-1.200l-.3-.2-3 .8.8-2.900-.2-.3A8.200 8.200 0 1 1 12 20.200Zm4.500-6.100c-.2-.1-1.500-.7-1.700-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.700 6.700 0 0 1-3.300-2.900c-.3-.4.2-.4.7-1.300v-.5L9.500 7.800c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3A2.900 2.900 0 0 0 6.800 10c0 1.300 1 2.600 1.100 2.800s1.900 2.900 4.600 4c1.700.8 2.400.8 3.200.7.500-.1 1.500-.6 1.700-1.200s.2-1.100.2-1.200-.3-.2-.6-.4Z" />
              </svg>
              {canAddToCart ? "Order on WhatsApp" : "Ask on WhatsApp"}
            </a>

            {/* Three facts people ask before ordering. The full text is in "Delivery & returns" below. */}
            <ul className="pdp-facts" aria-label="Payment, delivery and returns">
              <li>{deliveryFeeText}. {lahoreEtaLine}.</li>
              <li>
                {productAllowsCod(product) ? "Cash on Delivery with a booking advance." : "Prepaid order only."}
              </li>
              <li>{returnsWindowDays()}-day return if faulty or wrong item.</li>
            </ul>

            <div className="pdp-car-tools flex flex-col gap-2 sm:flex-row sm:items-stretch">
              <OnCarPreviewButton previews={product?.onCarPreviews} productName={product?.name || ""} />
            </div>

            {/* Upsells after the buy buttons so buyers reach Add to cart without scrolling past them. */}
            <RecommendedProductsQuickAdd products={product?.recommendedProducts || []} />

            <div className="product-accordions mt-6 border-t border-[#E5E5E5] pt-2 lg:mt-6">
              <AccordionSection
                id="description"
                title="Description"
                icon="Details"
                isOpen={openSection === "description"}
                onToggle={(sid) => setOpenSection(openSection === sid ? null : sid)}
              >
                {descriptionHtml ? (
                  <div
                    className="product-description prose prose-neutral max-w-none"
                    dangerouslySetInnerHTML={{ __html: descriptionHtml }}
                  />
                ) : descriptionPlain ? (
                  <p style={{ fontSize: 14, color: "#555555", lineHeight: 1.7, margin: 0 }}>{descriptionPlain}</p>
                ) : (
                  <p style={{ fontSize: 14, color: "#555555", lineHeight: 1.7, margin: 0 }}>No description available.</p>
                )}
                <SharedShopFacts product={product} />
              </AccordionSection>

              <AccordionSection
                id="fitment"
                title="Which cars it fits"
                icon="Fitment"
                isOpen={openSection === "fitment"}
                onToggle={(sid) => setOpenSection(openSection === sid ? null : sid)}
              >
                <VehicleCompatibilitySection product={product} carLinks={carLinks || []} />
                <ProductSpecificsPanel product={product} carLinks={carLinks || []} />
              </AccordionSection>

              {product.specifications?.length > 0 ? (
                <AccordionSection
                  id="specifications"
                  title="Features & Specifications"
                  icon="Specs"
                  isOpen={openSection === "specifications"}
                  onToggle={(sid) => setOpenSection(openSection === sid ? null : sid)}
                >
                  <div style={{ padding: "4px 0" }}>
                    {product.specifications.map((spec, i) => (
                      <div
                        key={i}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          padding: "10px 0",
                          borderBottom: i < product.specifications.length - 1 ? "1px solid #F5F5F5" : "none",
                        }}
                      >
                        <span style={{ fontSize: 13, color: "#111111", fontWeight: 600, width: "40%", minWidth: 120, flexShrink: 0, textAlign: "left" }}>{spec.label}</span>
                        <span style={{ fontSize: 13, color: "#111111", fontWeight: 600, flex: 1, textAlign: "left" }}>{spec.value}</span>
                      </div>
                    ))}
                  </div>
                </AccordionSection>
              ) : null}

              <AccordionSection
                id="delivery"
                title="Delivery & Returns"
                icon="Delivery"
                isOpen={openSection === "delivery"}
                onToggle={(sid) => setOpenSection(openSection === sid ? null : sid)}
              >
            {/* One compact delivery note — keep sentences short/unique (C19). */}
            <div
              style={{
                marginBottom: 12,
                padding: "12px 14px",
                background: "#F9FAFB",
                border: "1px solid #E5E7EB",
                borderRadius: 8,
                fontSize: 13,
                color: "#374151",
                lineHeight: 1.55,
              }}
            >
              <p style={{ margin: 0, fontWeight: 700, color: "#111" }}>Delivery</p>
              <p style={{ margin: "4px 0 0" }}>{lahoreEtaLine}.</p>
              <p style={{ margin: "4px 0 0" }}>{String(otherCitiesEtaLine).replace(/\.+$/, "")}.</p>
              <p style={{ margin: "4px 0 0" }}>{deliveryFeeText}.</p>
              <p style={{ margin: "4px 0 0" }}>
                {productAllowsCod(product) ? "COD booking advance applies." : prepaidDeliveryBoxLine()}
              </p>
              <p style={{ margin: "4px 0 0" }}>
                <Link href="/shipping-policy" className="font-semibold underline underline-offset-2">
                  Shipping policy
                </Link>
                {" · "}
                <Link href="/returns-policy" className="font-semibold underline underline-offset-2">
                  Returns
                </Link>
              </p>
            </div>

                <p style={{ margin: 0, fontSize: 13, color: "#555555", lineHeight: 1.7 }}>
                  {returnsPolicyCanonical()}{" "}
                  <Link href="/shipping-policy" className="font-semibold underline underline-offset-2">
                    Shipping policy
                  </Link>
                  {" · "}
                  <Link href="/returns-policy" className="font-semibold underline underline-offset-2">
                    returns policy
                  </Link>
                  . WhatsApp 03284010007 for order help.
                </p>
            {/* Discrete “Fast Nationwide Delivery” band removed from PDP (T5/C19) —
                same facts already appear once in the compact Delivery note + /shipping-policy. */}

            {(!productBadges || productBadges.enabled !== false) &&
              (() => {
                const source =
                  productBadges?.trustBadges?.length > 0
                    ? normalizeProductTrustBadges(productBadges.trustBadges)
                    : DEFAULT_PRODUCT_PAGE_TRUST_BADGES;
                const visible = source.filter((b) => b && b.enabled && String(b.text || "").trim());
                if (visible.length === 0) return null;
                return (
                  <div
                    className="product-trust-grid"
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                      gap: 6,
                      padding: "12px 0",
                      borderTop: "1px solid #F0F0F0",
                      borderBottom: "1px solid #F0F0F0",
                      margin: "8px 0",
                    }}
                  >
                    {visible.map((badge, i) => (
                      <div
                        key={`${badge.text}-${i}`}
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          textAlign: "center",
                          padding: "6px 2px",
                          gap: 4,
                        }}
                      >
                        <span style={{ fontSize: 18, lineHeight: 1 }}>{badge.icon || "✓"}</span>
                        <p
                          style={{
                            fontSize: 12,
                            fontWeight: 700,
                            color: "#111111",
                            margin: 0,
                            textTransform: "uppercase",
                            letterSpacing: "0.03em",
                            lineHeight: 1.2,
                          }}
                        >
                          {badge.text}
                        </p>
                        {badge.subtext ? (
                          <p style={{ fontSize: 12, color: "#5F5F5F", margin: 0, lineHeight: 1.3 }}>{badge.subtext}</p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                );
              })()}

            {(productBadges?.asianImportsBadge?.enabled === true && String(productBadges?.asianImportsBadge?.title || '').trim()) && (
              <div
                style={{
                  background: "#F8F8F8",
                  border: "1px solid #E5E5E5",
                  borderRadius: 6,
                  padding: "12px 14px",
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 10,
                  marginTop: 8,
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#555555" strokeWidth="1.5" aria-hidden>
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                <div>
                  <p
                    style={{
                      fontSize: 13,
                      fontWeight: 700,
                      color: "#111111",
                      margin: "0 0 2px",
                    }}
                  >
                    {productBadges?.asianImportsBadge?.title}
                  </p>
                  <p
                    style={{
                      fontSize: 11,
                      color: "#888888",
                      margin: 0,
                      lineHeight: 1.5,
                    }}
                  >
                    {productBadges?.asianImportsBadge?.description || ''}
                  </p>
                </div>
              </div>
            )}

            {productBadges?.qualityBadges?.filter((b) => b && b.enabled && String(b.text || "").trim()).length > 0 && (
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: 0,
                  padding: "12px 0",
                  borderTop: "1px solid #F0F0F0",
                }}
              >
                {productBadges.qualityBadges
                  .filter((b) => b && b.enabled && String(b.text || "").trim())
                  .map((badge, i, arr) => (
                    <span
                      key={`${badge.text}-${i}`}
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: "#555555",
                        letterSpacing: "0.04em",
                      }}
                    >
                      {badge.text}
                      {i < arr.length - 1 && (
                        <span
                          style={{
                            margin: "0 8px",
                            color: "#CCCCCC",
                          }}
                        >
                          |
                        </span>
                      )}
                    </span>
                  ))}
              </div>
            )}

              </AccordionSection>

              <AccordionSection
                id="reviews"
                title="Customer Reviews"
                icon="Reviews"
                isOpen={openSection === "reviews"}
                onToggle={(sid) => setOpenSection(openSection === sid ? null : sid)}
                badge={reviewCount > 0 ? `${reviewCount} reviews` : null}
              >
                <ProductReviews
                  embedded
                  productId={product._id || product.id}
                  productSlug={product.slug}
                  onReviewCountChange={(total, avg) => {
                    setReviewCount(total);
                    if (avg != null && Number.isFinite(Number(avg))) setReviewAverage(Number(avg));
                  }}
                />
              </AccordionSection>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "8px 0",
                borderTop: "1px solid #F0F0F0",
              }}
            >
              <button
                type="button"
                onClick={toggleWishlist}
                aria-pressed={isWishlisted}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  background: "none",
                  border: "1px solid",
                  borderColor: isWishlisted ? "#D72323" : "#E5E5E5",
                  borderRadius: 6,
                  padding: "6px 12px",
                  cursor: "pointer",
                  fontSize: 12,
                  fontWeight: 600,
                  color: isWishlisted ? "#D72323" : "#555555",
                }}
              >
                <svg className="wish-heart" data-on={isWishlisted ? "" : undefined} viewBox="0 0 24 24" width="16" height="16" aria-hidden>
                  <path d="M12 20.5S3.5 15.6 3.5 9.3A4.8 4.8 0 0 1 12 6.4a4.8 4.8 0 0 1 8.5 2.9c0 6.3-8.5 11.2-8.5 11.2z" />
                  <path className="wish-heart__fill" d="M12 20.5S3.5 15.6 3.5 9.3A4.8 4.8 0 0 1 12 6.4a4.8 4.8 0 0 1 8.5 2.9c0 6.3-8.5 11.2-8.5 11.2z" />
                </svg>{" "}
                Wishlist
              </button>

              <button
                type="button"
                onClick={toggleCompare}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  background: "none",
                  border: "1px solid",
                  borderColor: isCompared ? "#009688" : "#E5E5E5",
                  borderRadius: 6,
                  padding: "6px 12px",
                  cursor: "pointer",
                  fontSize: 12,
                  fontWeight: 600,
                  color: isCompared ? "#009688" : "#555555",
                }}
              >
                ⇄ Compare
              </button>

              <button
                type="button"
                onClick={() => {
                  if (navigator.share) {
                    navigator.share({
                      title: product.name,
                      url: window.location.href,
                    });
                  } else {
                    navigator.clipboard.writeText(window.location.href);
                    toast.success("Link copied!");
                  }
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  background: "none",
                  border: "1px solid #E5E5E5",
                  borderRadius: 6,
                  padding: "6px 12px",
                  cursor: "pointer",
                  fontSize: 12,
                  fontWeight: 600,
                  color: "#555555",
                }}
              >
                ↗ Share
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="pdp-rail">
        <RelatedProductsRail products={related} />
      </div>
      <RecentlyViewed slug={product?.slug} name={displayName || product?.name} image={images[0]?.url || ""} />

    </div>

    </>
  );
}
