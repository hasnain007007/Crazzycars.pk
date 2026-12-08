/** Default Pakistani payment method config (admin + store). */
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

/** Mongoose sub-schema fields for Settings.model */
export function pakistaniPaymentMethodsSchemaFields() {
  return {
    cod: {
      enabled: { type: Boolean, default: true },
      label: { type: String, default: "Cash on Delivery" },
      icon: { type: String, default: "cod" },
    },
    jazzcash: {
      enabled: { type: Boolean, default: false },
      label: { type: String, default: "JazzCash" },
      accountNumber: { type: String, default: "" },
      accountName: { type: String, default: "" },
      icon: { type: String, default: "jazzcash" },
    },
    easypaisa: {
      enabled: { type: Boolean, default: false },
      label: { type: String, default: "Easypaisa" },
      accountNumber: { type: String, default: "" },
      accountName: { type: String, default: "" },
      icon: { type: String, default: "easypaisa" },
    },
    bankTransfer: {
      enabled: { type: Boolean, default: false },
      label: { type: String, default: "Bank Transfer" },
      bankName: { type: String, default: "" },
      accountNumber: { type: String, default: "" },
      accountTitle: { type: String, default: "" },
      iban: { type: String, default: "" },
      icon: { type: String, default: "bank" },
    },
    hbl: {
      enabled: { type: Boolean, default: false },
      label: { type: String, default: "HBL" },
      accountNumber: { type: String, default: "" },
      accountTitle: { type: String, default: "" },
      icon: { type: String, default: "hbl" },
    },
    meezan: {
      enabled: { type: Boolean, default: false },
      label: { type: String, default: "Meezan Bank" },
      bankName: { type: String, default: "Meezan Bank" },
      accountNumber: { type: String, default: "" },
      accountTitle: { type: String, default: "" },
      iban: { type: String, default: "" },
      icon: { type: String, default: "meezan" },
    },
    ubl: {
      enabled: { type: Boolean, default: false },
      label: { type: String, default: "UBL" },
      accountNumber: { type: String, default: "" },
      accountTitle: { type: String, default: "" },
      icon: { type: String, default: "ubl" },
    },
  };
}

function hasPaymentAccountNumber(method) {
  return Boolean(String(method?.accountNumber || "").trim() || String(method?.iban || "").trim());
}

/** Storefront-visible methods — COD free; prepaid requires account/IBAN (CHK-004). */
export function getEnabledPakistaniMethods(methods) {
  const m = normalizePakistaniPaymentMethods(methods);
  return PAKISTANI_PAYMENT_METHOD_KEYS.filter((key) => {
    if (m[key]?.enabled !== true) return false;
    if (key === "cod") return true;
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

/**
 * True for cash on delivery. "jazzcash" contains "cash", so a plain includes("cash")
 * would wrongly treat JazzCash orders as COD.
 */
export function isCodPaymentMethod(method) {
  const m = String(method || "").toLowerCase().trim();
  if (!m || m.includes("jazz")) return false;
  return m === "cod" || m.includes("cod") || m.includes("cash");
}
