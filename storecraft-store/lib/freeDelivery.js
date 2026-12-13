/**
 * Shipping fee helpers (legacy filename).
 * Flat STORE_POLICY fee only — no order-value waiver.
 */
import { formatPrice, roundRupees } from "@/lib/currency";
import {
  collapseRepeatedCurrencyPrefix,
  fillAmountPlaceholder,
} from "@/lib/advanceMessageFormat";
import { isAdvancePaymentMethod } from "@/lib/pakistaniPaymentMethods";
import { STORE_POLICY } from "@/config/store-policy";
import { PREPAID_DISCOUNT_PERCENT, COD_ADVANCE_AMOUNT } from "@/config/checkout-money";
import {
  standardDeliveryFeeShort,
  defaultAdvancePaymentMessage,
  sanitizeAdvancePaymentMessage,
} from "@/lib/storePolicyCopy";
import { shippingFloorPKR } from "@/lib/shippingTier";

export { collapseRepeatedCurrencyPrefix, fillAmountPlaceholder };

const DEFAULT_ADVANCE_MESSAGE = `${defaultAdvancePaymentMessage()}\n\nBalance is collected on delivery.`;

export const DEFAULT_FREE_SHIPPING_THRESHOLD = 0;

export const DEFAULT_SHIPPING_RULES = {
  freeShippingThreshold: 0,
  freeShippingOnAdvancePayment: false,
  freeShippingOnOrderAbove: 0,
  freeShippingOnOrderAboveEnabled: false,
  advancePaymentMessage: DEFAULT_ADVANCE_MESSAGE,
  advancePaymentAmount: COD_ADVANCE_AMOUNT,
  advancePaymentMessageEnabled: true,
  advancePaymentMessageTitle: "Pay booking amount to confirm COD",
  advancePaymentDiscountEnabled: true,
  advancePaymentDiscountPercent: PREPAID_DISCOUNT_PERCENT,
  flatDeliveryCharge: STORE_POLICY.shipping.standardFeePKR,
};

/** Normalize storePayment shipping rule fields with fallbacks. */
export function normalizeShippingRules(storePayment) {
  const p = storePayment && typeof storePayment === "object" ? storePayment : {};
  return {
    ...p,
    freeShippingThreshold: 0,
    freeShippingOnAdvancePayment: false,
    freeShippingOnOrderAbove: 0,
    freeShippingOnOrderAboveEnabled: false,
    advancePaymentAmount: roundRupees(
      Number(p.advancePaymentAmount) || DEFAULT_SHIPPING_RULES.advancePaymentAmount
    ),
    advancePaymentMessageEnabled:
      p.advancePaymentMessageEnabled !== undefined ? Boolean(p.advancePaymentMessageEnabled) : true,
    advancePaymentMessageTitle:
      String(p.advancePaymentMessageTitle || "").trim() ||
      DEFAULT_SHIPPING_RULES.advancePaymentMessageTitle,
    advancePaymentMessage: sanitizeAdvancePaymentMessage(
      String(p.advancePaymentMessage || "").trim() || DEFAULT_ADVANCE_MESSAGE
    ),
    advancePaymentDiscountEnabled:
      p.advancePaymentDiscountEnabled !== undefined
        ? Boolean(p.advancePaymentDiscountEnabled)
        : true,
    advancePaymentDiscountPercent: Math.min(
      100,
      Math.max(
        0,
        Number(p.advancePaymentDiscountPercent) || PREPAID_DISCOUNT_PERCENT
      )
    ),
    flatDeliveryCharge: STORE_POLICY.shipping.standardFeePKR,
  };
}

export function computeAdvancePaymentDiscount({
  amountAfterCoupon,
  paymentMethod,
  storePayment,
  /** When true, cart has a body kit — no prepaid % (full price policy). */
  hasBodyKit = false,
}) {
  const sp = normalizeShippingRules(storePayment);
  if (sp.advancePaymentDiscountEnabled === false) {
    return { discount: 0, percent: 0, applied: false };
  }
  if (hasBodyKit) {
    return { discount: 0, percent: sp.advancePaymentDiscountPercent, applied: false };
  }
  if (!isAdvancePaymentMethod(paymentMethod)) {
    return { discount: 0, percent: sp.advancePaymentDiscountPercent, applied: false };
  }
  const base = Math.max(0, Number(amountAfterCoupon) || 0);
  const percent = sp.advancePaymentDiscountPercent;
  const discount = roundRupees(base * (percent / 100));
  return { discount, percent, applied: discount > 0 };
}

/** @deprecated Always 0 — no order-value courier waiver. */
export function getFreeShippingThreshold() {
  return 0;
}

/** @deprecated Always 0. */
export function getProgressBarThreshold() {
  return 0;
}

/** @deprecated Always 0. */
export function getEffectiveFreeDeliveryThreshold() {
  return 0;
}

/** @deprecated Use {@link standardDeliveryFeeShort}. */
export function formatFreeDeliveryThreshold() {
  return standardDeliveryFeeShort();
}

/** No courier-waiver progress — stub for leftover callers. */
export function getCodFreeDeliveryProgress() {
  return { unlocked: true, remaining: 0, percent: 100, threshold: 0 };
}

/** Strip complimentary-courier marketing fields from shipping API responses. */
export function toPublicShippingQuote(raw) {
  if (!raw || typeof raw !== "object") return raw;
  const {
    isFree: _isFree,
    freeReason: _freeReason,
    freeShippingThreshold: _freeThreshold,
    freeShippingEnabled: _freeEnabled,
    freeShippingNote: _freeNote,
    showFreeShippingProgress: _freeProgress,
    freeApplied: _freeApplied,
    freeDeliveryThreshold: _freeDeliveryThreshold,
    ...rest
  } = raw;
  return rest;
}

/**
 * Apply store policy on top of zone/courier quotes.
 * Courier is always charged — never waive the fee for order value.
 * Floor = STORE_POLICY.shipping.standardFeePKR (regular) or bulkyFeePKR; final = MAX(floor, zone).
 * Body-kit-only carts (shopPaidFreightOnly): floor 0 — customer pays at receiving shop.
 */
export function applyShippingRules({
  storePayment,
  baseDeliveryCharge,
  zoneShippingCost,
  hasBulky = false,
  shopPaidFreightOnly = false,
} = {}) {
  normalizeShippingRules(storePayment);
  if (shopPaidFreightOnly) {
    return {
      shippingCost: 0,
      isFree: false,
      freeReason: null,
      orderAboveThreshold: 0,
      orderAboveEnabled: false,
      freeDeliveryThreshold: 0,
      baseDeliveryCharge: 0,
      hasBulky: false,
      shopPaidFreightOnly: true,
      shippingFloor: 0,
    };
  }
  const floor = shippingFloorPKR(!!hasBulky);
  const rawBase =
    baseDeliveryCharge !== undefined && baseDeliveryCharge !== null
      ? baseDeliveryCharge
      : zoneShippingCost;
  const hasExplicitBase =
    rawBase !== undefined && rawBase !== null && Number.isFinite(Number(rawBase));
  const explicitBase = hasExplicitBase ? Math.max(0, Number(rawBase) || 0) : null;
  const cost = Math.max(floor, explicitBase != null && explicitBase > 0 ? explicitBase : floor);

  return {
    shippingCost: cost,
    isFree: false,
    freeReason: null,
    orderAboveThreshold: 0,
    orderAboveEnabled: false,
    freeDeliveryThreshold: 0,
    baseDeliveryCharge: cost,
    hasBulky: !!hasBulky,
    shopPaidFreightOnly: false,
    shippingFloor: floor,
  };
}

/** Canonical local WhatsApp / phone from STORE_POLICY (e.g. 03284010007). */
export function storePolicyWhatsApp() {
  return String(STORE_POLICY.contact?.whatsapp || STORE_POLICY.contact?.phone || "").trim();
}

export function formatWhatsAppDisplay(whatsapp) {
  const raw = String(whatsapp || storePolicyWhatsApp()).replace(/\D/g, "");
  if (!raw) return storePolicyWhatsApp();
  if (raw.startsWith("92") && raw.length >= 12) return `0${raw.slice(2)}`;
  if (raw.startsWith("0")) return raw;
  if (raw.length === 10) return `0${raw}`;
  return raw;
}

/** Digits for wa.me / tel links (923…). */
export function whatsappWaMeDigits(whatsapp) {
  const display = formatWhatsAppDisplay(whatsapp || storePolicyWhatsApp());
  return String(display).replace(/\D/g, "").replace(/^0/, "92");
}

/** Substitute {whatsapp} in CMS / default copy. */
export function applyWhatsAppPlaceholder(text, whatsapp) {
  const wa = formatWhatsAppDisplay(whatsapp || storePolicyWhatsApp());
  return String(text || "").replace(/\{whatsapp\}/gi, wa);
}

/**
 * Fill {amount} / {whatsapp} in CMS advance templates.
 * Normalises Rs./PKR so CMS "Rs. {amount}" never becomes "Rs. Rs.300".
 */
export function formatAdvancePaymentMessage(message, amount, whatsapp) {
  const amt = Math.max(0, Number(amount) || 0);
  const amountStr = formatPrice(amt);
  // Templates say "Rs. {amount}" and formatPrice already adds "Rs." — swallow the template's
  // own prefix and collapse any doubled currency prefix.
  const body = String(message || DEFAULT_ADVANCE_MESSAGE)
    .replace(/(Rs\.?\s*|PKR\s*)\{amount\}/gi, amountStr)
    .replace(/\{amount\}/gi, amountStr)
    .replace(/(Rs\.?\s*){2,}/gi, "Rs.");
  return applyWhatsAppPlaceholder(body, whatsapp);
}

/** Account lines for COD delivery-charge advance payment box. */
export function getAdvancePaymentAccountLines(pakistaniPaymentMethods) {
  const pm = pakistaniPaymentMethods || {};
  const bank = pm.bankTransfer?.enabled !== false ? pm.bankTransfer : null;
  const source = bank?.accountNumber || bank?.iban ? bank : pm.meezan?.accountNumber ? pm.meezan : bank;
  if (!source) return [];
  const lines = [];
  if (source.bankName) lines.push({ label: "Bank", value: source.bankName });
  if (source.accountNumber) lines.push({ label: "Account", value: source.accountNumber });
  if (source.accountTitle) lines.push({ label: "Title", value: source.accountTitle });
  if (source.iban) lines.push({ label: "IBAN", value: source.iban });
  return lines;
}

export function shouldShowAdvancePaymentMessage({ paymentMethod, shippingCost, storePayment }) {
  const sp = normalizeShippingRules(storePayment);
  if (!sp.advancePaymentMessageEnabled) return false;
  const pm = String(paymentMethod || "cod").toLowerCase();
  if (pm !== "cod") return false;
  // Booking rule (default): always prompt for COD advance; legacy: only when shipping > 0.
  if (COD_ADVANCE_AMOUNT > 0) return true;
  return Math.max(0, Number(shippingCost) || 0) > 0;
}

export function buildAdvancePaymentOrderNote(storePayment, whatsapp = "", pakistaniPaymentMethods = null) {
  const sp = normalizeShippingRules(storePayment);
  if (!sp.advancePaymentMessageEnabled) return "";
  const body = formatAdvancePaymentMessage(
    sp.advancePaymentMessage,
    sp.advancePaymentAmount,
    whatsapp
  );
  const accounts = getAdvancePaymentAccountLines(pakistaniPaymentMethods)
    .map((l) => `${l.label}: ${l.value}`)
    .join(" | ");
  const title = sp.advancePaymentMessageTitle;
  const full = accounts ? `${body} | ${accounts}` : body;
  return title ? `${title}: ${full}` : full;
}
