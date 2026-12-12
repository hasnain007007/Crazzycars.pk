/**
 * Browser notifications (Web Push) for cart reminders.
 *
 * Keys: WEB_PUSH_VAPID_PUBLIC / WEB_PUSH_VAPID_PRIVATE if set; otherwise a P-256 key pair is
 * derived one-way from JWT_SECRET (same idea as lib/mobile/jwtSecret.js), so nothing extra has
 * to be configured on the server. Changing JWT_SECRET changes the keys; old browser
 * subscriptions then stop working and people are simply asked again next time.
 *
 * No DB imports here, so it is unit-testable.
 */
import { createECDH, createHmac } from "node:crypto";

const KEY_LABEL = "crazzycars-web-push-vapid-v1";
/** Order of the P-256 curve: a private key must be 1 … n-1. */
const P256_N = BigInt("0xFFFFFFFF00000000FFFFFFFFFFFFFFFFBCE6FAADA7179E84F3B9CAC2FC632551");

const b64url = (buf) => Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

let cachedKeys = null;
let cachedFrom = "";

/** { publicKey, privateKey } as base64url strings, or null when no secret is available. */
export function vapidKeys() {
  const pub = String(process.env.WEB_PUSH_VAPID_PUBLIC || "").trim();
  const priv = String(process.env.WEB_PUSH_VAPID_PRIVATE || "").trim();
  if (pub && priv) return { publicKey: pub, privateKey: priv };

  const secret = String(process.env.JWT_SECRET || "").trim();
  if (secret.length < 16) return null;
  if (cachedKeys && cachedFrom === secret) return cachedKeys;

  for (let i = 0; i < 16; i++) {
    const d = createHmac("sha256", secret).update(`${KEY_LABEL}|${i}`).digest();
    const n = BigInt(`0x${d.toString("hex")}`);
    if (n === 0n || n >= P256_N) continue;
    const ecdh = createECDH("prime256v1");
    ecdh.setPrivateKey(d);
    cachedKeys = { publicKey: b64url(ecdh.getPublicKey()), privateKey: b64url(d) };
    cachedFrom = secret;
    return cachedKeys;
  }
  return null;
}

/**
 * The server POSTs to a subscription's endpoint, so only real browser push services are
 * accepted (otherwise a fake "subscription" could make the server call any address).
 */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^android\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /^push\.services\.mozilla\.com$/,
  /^web\.push\.apple\.com$/,
  /^[a-z0-9-]+\.push\.apple\.com$/,
  /^[a-z0-9-]+\.notify\.windows\.com$/,
];

export function isAllowedPushEndpoint(endpoint) {
  try {
    const u = new URL(String(endpoint || ""));
    if (u.protocol !== "https:" || u.port) return false;
    return PUSH_HOSTS.some((re) => re.test(u.hostname.toLowerCase()));
  } catch {
    return false;
  }
}

/** Clean a browser PushSubscription JSON into what we store, or null if it is not usable. */
export function cleanSubscription(raw) {
  const endpoint = String(raw?.endpoint || "").trim();
  const p256dh = String(raw?.keys?.p256dh || "").trim();
  const auth = String(raw?.keys?.auth || "").trim();
  if (!endpoint || endpoint.length > 1000 || !isAllowedPushEndpoint(endpoint)) return null;
  if (!/^[A-Za-z0-9_-]{80,100}$/.test(p256dh) || !/^[A-Za-z0-9_-]{16,30}$/.test(auth)) return null;
  return { endpoint, p256dh, auth };
}

/**
 * Send one notification. Returns { ok, gone?, error? } and never throws.
 * `gone` = the browser unsubscribed (404/410): drop the subscription.
 */
export async function sendWebPush(sub, payload, { subject = "https://crazzycars.pk", ttl = 6 * 3600 } = {}) {
  const keys = vapidKeys();
  if (!keys) return { ok: false, error: "Push keys are not available." };
  if (!sub?.endpoint || !isAllowedPushEndpoint(sub.endpoint)) return { ok: false, gone: true, error: "Bad endpoint." };
  try {
    const mod = await import("web-push");
    // CommonJS package: Next's server bundle may expose it as the module itself or as .default.
    const webpush = typeof mod.sendNotification === "function" ? mod : mod.default;
    const res = await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(payload),
      { TTL: ttl, urgency: "normal", vapidDetails: { subject, publicKey: keys.publicKey, privateKey: keys.privateKey }, timeout: 10_000 }
    );
    return { ok: res.statusCode >= 200 && res.statusCode < 300 };
  } catch (err) {
    const code = Number(err?.statusCode) || 0;
    return { ok: false, gone: code === 404 || code === 410, error: String(err?.body || err?.message || `HTTP ${code}`).slice(0, 200) };
  }
}

const rupees = (n) => `Rs ${Math.round(Number(n) || 0).toLocaleString("en-PK")}`;

function shortName(s, max = 42) {
  const t = String(s || "").replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

/**
 * The notification for reminder `step` (1 = first, 2 = next day, …).
 * `clickUrl` must already be absolute (the click goes through /api/cart/r for tracking).
 */
export function buildCartPushPayload({ items, subtotal, clickUrl, imageUrl = "", step = 1 }) {
  const list = Array.isArray(items) ? items : [];
  const first = shortName(list[0]?.name || "your item");
  const more = list.length > 1 ? ` + ${list.length - 1} more` : "";
  const total = Number(subtotal) > 0 ? ` · ${rupees(subtotal)}` : "";
  const copy =
    step <= 1
      ? { title: "Your cart is waiting", body: `${first}${more}${total}. Tap to finish your order.` }
      : { title: "Still want it?", body: `${first} is still saved in your cart. Ordering takes a minute.` };
  return {
    ...copy,
    url: clickUrl,
    tag: "cc-cart",
    icon: "/apple-touch-icon.png",
    image: imageUrl || undefined,
  };
}
