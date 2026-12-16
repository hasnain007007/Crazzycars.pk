/** Default Pakistani payment method config (storefront). */
export const DEFAULT_PAKISTANI_PAYMENT_METHODS = {
  cod: {
    enabled: true,
    label: "Cash on Delivery",
    icon: "cod",
  },
  jazzcash: {
    enabled: false,
    label: "JazzCash",
    accountNumber: "",
    accountName: "",
    icon: "jazzcash",
  },
  easypaisa: {
    enabled: false,
    label: "Easypaisa",
    accountNumber: "",
    accountName: "",
    icon: "easypaisa",
  },
  bankTransfer: {
    enabled: false,
    label: "Bank Alfalah",
    bankName: "Alfalah",
    accountNumber: "",
    accountTitle: "",
    iban: "",
    icon: "bank",
  },
  hbl: {
    enabled: false,
    label: "HBL",
    accountNumber: "",
    accountTitle: "",
    icon: "hbl",
  },
  meezan: {
    enabled: false,
    label: "Meezan Bank",
    bankName: "Meezan Bank",
    accountNumber: "",
    accountTitle: "",
    iban: "",
    icon: "meezan",
  },
  ubl: {
    enabled: false,
    label: "UBL",
    accountNumber: "",
    accountTitle: "",
    icon: "ubl",
  },
};

export const PAKISTANI_PAYMENT_METHOD_KEYS = [
  "cod",
  "jazzcash",
  "easypaisa",
  "bankTransfer",
  "hbl",
  "meezan",
  "ubl",
];

export function normalizePakistaniPaymentMethods(raw) {
  const base = { ...DEFAULT_PAKISTANI_PAYMENT_METHODS };
  if (!raw || typeof raw !== "object") return base;
  const out = {};
  for (const key of PAKISTANI_PAYMENT_METHOD_KEYS) {
    const def = base[key] || {};
    const src = raw[key] && typeof raw[key] === "object" ? raw[key] : {};
    out[key] = { ...def, ...src };
    if (key === "cod" && src.enabled === undefined) {
      out.cod.enabled = def.enabled !== false;
    }
  }
  if (!out.cod.enabled && Object.values(out).every((m) => !m.enabled)) {
    out.cod.enabled = true;
  }
  return out;
}

function hasPaymentAccountNumber(method) {
  return Boolean(String(method?.accountNumber || "").trim() || String(method?.iban || "").trim());
}

/**
 * Enabled payment methods for storefront UI.
 * Easypaisa (and other wallets/banks) stay hidden until an account number/IBAN exists.
 * COD never requires account numbers.
 */
export function getEnabledPakistaniMethods(methods) {
  const m = normalizePakistaniPaymentMethods(methods);
  return PAKISTANI_PAYMENT_METHOD_KEYS.filter((key) => {
    if (m[key]?.enabled !== true) return false;
    if (key === "cod") return true;
    // All prepaid wallets/banks need payout details before storefront shows them (CHK-004).
    return hasPaymentAccountNumber(m[key]);
  }).map((key) => ({
    key,
    ...m[key],
  }));
}

export function isOfflinePakistaniPayment(method) {
  const id = String(method || "cod");
  if (id === "stripe" || id === "paypal") return false;
  return PAKISTANI_PAYMENT_METHOD_KEYS.includes(id);
}

/** JazzCash, Easypaisa, banks, etc. — paid before dispatch, not Cash on Delivery. */
export function isAdvancePaymentMethod(method) {
  const id = String(method || "cod").trim();
  if (!id || id.toLowerCase() === "cod") return false;
  if (id === "stripe" || id === "paypal") return false;
  return PAKISTANI_PAYMENT_METHOD_KEYS.includes(id);
}

/**
 * A pay-in-full method checkout really offers, or undefined. Works with the redacted settings that
 * normal pages get: account numbers are stripped there and `hasAccountDetails` says they exist.
 */
export function offeredPrepaidMethod(methods) {
  const m = methods && typeof methods === "object" ? methods : {};
  return PAKISTANI_PAYMENT_METHOD_KEYS.find(
    (key) => isAdvancePaymentMethod(key) && m[key]?.enabled === true && (m[key].hasAccountDetails === true || hasPaymentAccountNumber(m[key]))
  );
}
