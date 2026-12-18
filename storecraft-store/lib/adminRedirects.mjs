/**
 * Admin > Redirects for the storefront middleware (edge-safe: no Mongo here).
 *
 * The middleware cannot open MongoDB, so it reads a small JSON map from
 * /api/store/redirect-map over loopback and keeps it in memory for 5 minutes.
 * First request after a cold start waits at most ~1.2 s; later refreshes are
 * in the background, so a slow DB never blocks shoppers.
 */

const TTL_MS = 5 * 60 * 1000;
const FIRST_LOAD_TIMEOUT_MS = 1200;

let cache = { map: new Map(), at: 0 };
let inflight = null;

/** Normalise a path for exact matching: lower-case, no trailing slash, no query. */
export function normaliseRedirectPath(p) {
  let s = String(p || "").trim();
  if (!s) return "";
  try {
    if (/^https?:\/\//i.test(s)) s = new URL(s).pathname;
  } catch {
    return "";
  }
  s = s.split("?")[0].split("#")[0];
  if (!s.startsWith("/")) s = `/${s}`;
  return s.replace(/\/+$/, "").toLowerCase() || "/";
}

/**
 * Build the lookup map from DB rows. Drops unsafe rows: empty, self-redirects,
 * off-site targets, and targets into private paths.
 * @param {{ fromPath: string, toPath: string, type?: number }[]} rows
 */
export function buildAdminRedirectMap(rows) {
  const map = new Map();
  for (const r of Array.isArray(rows) ? rows : []) {
    const from = normaliseRedirectPath(r?.fromPath);
    let to = String(r?.toPath || "").trim();
    if (!from || from === "/" || !to) continue;
    if (/^https?:\/\//i.test(to)) {
      try {
        const u = new URL(to);
        if (!/(^|\.)crazzycars\.pk$/i.test(u.hostname)) continue;
        to = `${u.pathname}${u.search}`;
      } catch {
        continue;
      }
    }
    if (!to.startsWith("/") || to.startsWith("//")) continue;
    if (/^\/(api|admin|account|checkout)(\/|$)/i.test(to)) continue;
    if (normaliseRedirectPath(to) === from) continue;
    map.set(from, { to, status: Number(r?.type) === 302 ? 302 : 301 });
  }
  return map;
}

async function load(loadUrl) {
  const res = await fetch(loadUrl, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`redirect-map ${res.status}`);
  const json = await res.json();
  cache = { map: buildAdminRedirectMap(json?.redirects), at: Date.now() };
}

function refresh(loadUrl) {
  if (!inflight) {
    inflight = load(loadUrl)
      .catch(() => {
        // Keep the old map; try again in a minute instead of every request.
        cache = { map: cache.map, at: Date.now() - TTL_MS + 60_000 };
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

/**
 * @param {string} lowerPath request path (already lower-cased)
 * @param {string} loadUrl absolute URL of /api/store/redirect-map
 * @returns {Promise<{ to: string, status: number } | null>}
 */
export async function resolveAdminRedirect(lowerPath, loadUrl) {
  const stale = Date.now() - cache.at > TTL_MS;
  if (stale) {
    const p = refresh(loadUrl);
    if (cache.at === 0) {
      await Promise.race([p, new Promise((r) => setTimeout(r, FIRST_LOAD_TIMEOUT_MS))]);
    }
  }
  if (!cache.map.size) return null;
  return cache.map.get(normaliseRedirectPath(lowerPath)) || null;
}

/** Test hook. */
export function __resetAdminRedirectCache() {
  cache = { map: new Map(), at: 0 };
  inflight = null;
}
