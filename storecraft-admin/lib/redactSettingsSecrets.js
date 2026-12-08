/**
 * Drop retired card-processor blobs and mask live secrets from settings JSON.
 * Mongo may still hold leftover Stripe/PayPal keys; they must never serialize.
 * Apply only on the way out — never mutate the saved document with this.
 */

function maskSecret(value) {
  const t = String(value || "");
  if (!t) return { empty: true, masked: "", configured: false };
  return {
    empty: false,
    masked: t.length > 8 ? `••••${t.slice(-4)}` : "••••",
    configured: true,
  };
}

export function redactSettingsSecrets(raw) {
  if (!raw || typeof raw !== "object") return raw;
  const clone = JSON.parse(JSON.stringify(raw));
  if (clone.payment && typeof clone.payment === "object") {
    delete clone.payment.stripe;
    delete clone.payment.paypal;
    delete clone.payment.stripeSecretKey;
    delete clone.payment.stripePublishableKey;
    delete clone.payment.stripeWebhookSecret;
    delete clone.payment.stripeEnabled;
  }
  // Mask CAPI token in GET responses — UI keeps a local value after typing; empty means "unchanged".
  if (clone.seo && typeof clone.seo === "object" && clone.seo.metaCapiAccessToken) {
    const t = String(clone.seo.metaCapiAccessToken);
    clone.seo.metaCapiAccessTokenMasked = t.length > 8 ? `••••${t.slice(-4)}` : "••••";
    clone.seo.metaCapiAccessToken = "";
    clone.seo.metaCapiConfigured = true;
  }
  // Courier API keys — any logged-in role can GET /api/settings; never return plaintext keys.
  if (clone.courier && typeof clone.courier === "object") {
    const postex = maskSecret(clone.courier.postexApiKey);
    if (!postex.empty) {
      clone.courier.postexApiKeyMasked = postex.masked;
      clone.courier.postexApiKeyConfigured = true;
      clone.courier.postexApiKey = "";
    } else {
      clone.courier.postexApiKeyConfigured = false;
    }
    const rc = maskSecret(clone.courier.runCourierApiKey);
    if (!rc.empty) {
      clone.courier.runCourierApiKeyMasked = rc.masked;
      clone.courier.runCourierApiKeyConfigured = true;
      clone.courier.runCourierApiKey = "";
    } else {
      clone.courier.runCourierApiKeyConfigured = false;
    }
  }
  return clone;
}

/** Ignore retired provider fields on PUT so they cannot be written back. */
export function omitBlankPaymentSecrets(payment) {
  if (!payment || typeof payment !== "object") return payment;
  const next = { ...payment };
  delete next.stripe;
  delete next.paypal;
  delete next.stripeSecretKey;
  delete next.stripePublishableKey;
  delete next.stripeWebhookSecret;
  delete next.stripeEnabled;
  return next;
}

/** Keep existing CAPI token when admin saves SEO without re-entering the secret. */
export function omitBlankSeoSecrets(seo) {
  if (!seo || typeof seo !== "object") return seo;
  const next = { ...seo };
  if (!String(next.metaCapiAccessToken || "").trim()) {
    delete next.metaCapiAccessToken;
  }
  delete next.metaCapiAccessTokenMasked;
  delete next.metaCapiConfigured;
  return next;
}

/** Keep existing courier API keys when UI sends blank (masked) values. */
export function omitBlankCourierSecrets(courier) {
  if (!courier || typeof courier !== "object") return courier;
  const next = { ...courier };
  if (!String(next.postexApiKey || "").trim()) {
    delete next.postexApiKey;
  }
  if (!String(next.runCourierApiKey || "").trim()) {
    delete next.runCourierApiKey;
  }
  delete next.postexApiKeyMasked;
  delete next.postexApiKeyConfigured;
  delete next.runCourierApiKeyMasked;
  delete next.runCourierApiKeyConfigured;
  return next;
}
