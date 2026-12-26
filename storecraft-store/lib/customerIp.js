/**
 * Capture customer IP / device at checkout for admin order ops.
 */

const PRIVATE_IP_RE =
  /^(::1|localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.|fc00:|fe80:|::ffff:127\.)/i;

/**
 * Cloudflare's published edge ranges (https://www.cloudflare.com/ips/).
 * Only a request that really arrived from one of these may set the visitor IP
 * through cf-connecting-ip / true-client-ip; from anyone else those headers are
 * ignored, so they cannot be faked to dodge rate limits.
 */
const CLOUDFLARE_V4 = [
  "173.245.48.0/20", "103.21.244.0/22", "103.22.200.0/22", "103.31.4.0/22",
  "141.101.64.0/18", "108.162.192.0/18", "190.93.240.0/20", "188.114.96.0/20",
  "197.234.240.0/22", "198.41.128.0/17", "162.158.0.0/15", "104.16.0.0/13",
  "104.24.0.0/14", "172.64.0.0/13", "131.0.72.0/22",
];
const CLOUDFLARE_V6 = [
  "2400:cb00::/32", "2606:4700::/32", "2803:f800::/32", "2405:b500::/32",
  "2405:8100::/32", "2a06:98c0::/29", "2c0f:f248::/32",
];

function ipv4ToInt(ip) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (!m) return null;
  const parts = m.slice(1).map(Number);
  if (parts.some((n) => n > 255)) return null;
  return ((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3];
}

function ipv6ToBigInt(ip) {
  const s = String(ip || "").toLowerCase().split("%")[0];
  if (!s.includes(":") || !/^[0-9a-f:]+$/.test(s)) return null;
  const halves = s.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const fill = halves.length === 2 ? 8 - head.length - tail.length : 0;
  if (fill < 0 || (halves.length === 1 && head.length !== 8)) return null;
  const groups = [...head, ...Array(fill).fill("0"), ...tail];
  if (groups.length !== 8 || groups.some((g) => g.length > 4)) return null;
  return groups.reduce((acc, g) => (acc << 16n) + BigInt(parseInt(g || "0", 16)), 0n);
}

function inCidr(ip, cidr) {
  const [base, bitsRaw] = cidr.split("/");
  const bits = Number(bitsRaw);
  if (base.includes(":")) {
    const a = ipv6ToBigInt(ip);
    const b = ipv6ToBigInt(base);
    if (a === null || b === null) return false;
    const shift = BigInt(128 - bits);
    return a >> shift === b >> shift;
  }
  const a = ipv4ToInt(ip);
  const b = ipv4ToInt(base);
  if (a === null || b === null) return false;
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
  return ((a & mask) >>> 0) === ((b & mask) >>> 0);
}

export function isCloudflareIp(ip) {
  const s = cleanIp(ip);
  if (!s) return false;
  const list = s.includes(":") ? CLOUDFLARE_V6 : CLOUDFLARE_V4;
  return list.some((c) => inCidr(s, c));
}

function cleanIp(raw) {
  const ip = String(raw || "")
    .trim()
    .replace(/^::ffff:/i, "");
  if (!ip || ip.toLowerCase() === "unknown" || ip.length > 64) return "";
  return ip;
}

/**
 * The visitor's IP.
 * - The server's proxy (Traefik) puts the address that actually connected last
 *   in x-forwarded-for (and in x-real-ip).
 * - When that address is Cloudflare, the visitor is in cf-connecting-ip.
 * - Otherwise the connecting address is the visitor; any cf-/true-client-ip
 *   header it sent is ignored.
 * With no proxy headers at all (local dev) the old order is kept.
 */
export function clientIpFromHeaders(request) {
  if (!request?.headers?.get) return "";
  const h = (name) => request.headers.get(name);
  const forwarded = String(h("x-forwarded-for") || "")
    .split(",")
    .map(cleanIp)
    .filter(Boolean);
  const peer = forwarded[forwarded.length - 1] || cleanIp(h("x-real-ip"));
  if (peer) {
    if (isCloudflareIp(peer)) {
      return (cleanIp(h("cf-connecting-ip")) || cleanIp(h("true-client-ip")) || peer).slice(0, 64);
    }
    return peer.slice(0, 64);
  }
  for (const raw of [h("cf-connecting-ip"), h("true-client-ip"), h("x-client-ip")]) {
    const ip = cleanIp(raw);
    if (ip) return ip.slice(0, 64);
  }
  return "";
}

export function clientUserAgent(request) {
  const ua = String(request?.headers?.get?.("user-agent") || "").trim();
  return ua.slice(0, 500);
}

/** Short device label for admin UI (iPhone, Android, Desktop, …). */
export function deviceLabelFromUserAgent(ua) {
  const s = String(ua || "");
  if (!s) return "";
  if (/iPhone/i.test(s)) return "iPhone";
  if (/iPad/i.test(s)) return "iPad";
  if (/Android/i.test(s)) return "Android";
  if (/Windows Phone/i.test(s)) return "Windows Phone";
  if (/Macintosh|Mac OS X/i.test(s)) return "Mac";
  if (/Windows NT/i.test(s)) return "Windows";
  if (/Linux/i.test(s)) return "Linux";
  if (/CrOS/i.test(s)) return "ChromeOS";
  return "Device";
}

function isPublicIp(ip) {
  const s = String(ip || "").trim();
  if (!s) return false;
  if (PRIVATE_IP_RE.test(s)) return false;
  // Very rough IPv4 / IPv6 presence check
  return /[:.]/.test(s);
}

async function fetchJson(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      cache: "no-store",
      headers: { accept: "application/json" },
    });
    if (!res.ok) return null;
    return await res.json().catch(() => null);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const clip = (v, n) => String(v || "").trim().slice(0, n);

/** GeoJS (HTTPS, no key, no published limit). */
async function geoFromGeoJs(ip, timeoutMs) {
  const d = await fetchJson(`https://get.geojs.io/v1/ip/geo/${encodeURIComponent(ip)}.json`, timeoutMs);
  if (!d || (!d.country_code && !d.city)) return null;
  return {
    ip: clip(d.ip || ip, 64),
    city: clip(d.city, 80),
    region: clip(d.region, 80),
    country: clip(d.country, 80),
    countryCode: clip(d.country_code, 8).toUpperCase(),
    isp: clip(d.organization_name, 120),
  };
}

/** ip-api.com (HTTP, 45 requests/minute) — fallback. */
async function geoFromIpApi(ip, timeoutMs) {
  const d = await fetchJson(
    `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,country,countryCode,regionName,city,isp,query`,
    timeoutMs
  );
  if (!d || d.status !== "success") return null;
  return {
    ip: clip(d.query || ip, 64),
    city: clip(d.city, 80),
    region: clip(d.regionName, 80),
    country: clip(d.country, 80),
    countryCode: clip(d.countryCode, 8).toUpperCase(),
    isp: clip(d.isp, 120),
  };
}

/**
 * Best-effort city / country / network for a public IP. Never throws; skips private IPs.
 * Tries GeoJS, then ip-api.com.
 */
export async function lookupIpGeo(ip, { timeoutMs = 1500 } = {}) {
  const clean = String(ip || "").trim();
  if (!isPublicIp(clean)) return null;
  return (await geoFromGeoJs(clean, timeoutMs)) || (await geoFromIpApi(clean, timeoutMs));
}

const GEO_CACHE = new Map();
const GEO_CACHE_MAX = 5000;
const GEO_HIT_MS = 24 * 60 * 60 * 1000;
const GEO_MISS_MS = 5 * 60 * 1000;

/**
 * lookupIpGeo with an in-memory cache (a day for hits, 5 min for misses) so live-visitor
 * heartbeats do not repeat the lookup.
 */
export async function cachedIpGeo(ip, opts) {
  const key = String(ip || "").trim();
  if (!isPublicIp(key)) return null;
  const now = Date.now();
  const hit = GEO_CACHE.get(key);
  if (hit && hit.expires > now) return hit.geo;
  const geo = await lookupIpGeo(key, opts);
  if (GEO_CACHE.size >= GEO_CACHE_MAX) GEO_CACHE.delete(GEO_CACHE.keys().next().value);
  GEO_CACHE.set(key, { geo, expires: now + (geo ? GEO_HIT_MS : GEO_MISS_MS) });
  return geo;
}

/**
 * Full snapshot to stamp on Order at checkout.
 */
export async function customerNetworkFromRequest(request) {
  const ip = clientIpFromHeaders(request);
  const userAgent = clientUserAgent(request);
  const device = deviceLabelFromUserAgent(userAgent);
  // Usually cached from the visitor's live-presence heartbeats, so checkout does not wait.
  const geo = ip ? await cachedIpGeo(ip, { timeoutMs: 1200 }) : null;
  return {
    customerIp: ip,
    customerUserAgent: userAgent,
    customerDevice: device,
    customerIpGeo: geo
      ? {
          city: geo.city,
          region: geo.region,
          country: geo.country,
          countryCode: geo.countryCode,
          isp: geo.isp,
        }
      : null,
  };
}

/** Human one-liner for admin list/detail. */
export function formatCustomerIpSummary({
  customerIp,
  customerDevice,
  customerIpGeo,
} = {}) {
  const ip = String(customerIp || "").trim();
  if (!ip) return "";
  const parts = [];
  if (customerDevice) parts.push(customerDevice);
  parts.push(ip);
  const city = customerIpGeo?.city;
  const country = customerIpGeo?.countryCode || customerIpGeo?.country;
  if (city || country) {
    parts.push([city, country].filter(Boolean).join(", "));
  }
  return parts.join(" · ");
}
