/**
 * IndexNow: tell Bing (and other IndexNow search engines) which pages changed, right
 * after the admin saves a product, category or post. The key is public by design: it
 * is served at /<key>.txt so the search engine can check the site owns it.
 */
export const INDEXNOW_KEY = "60d4c3a0d600c9cba3d7a265a3a1a726";
const ENDPOINT = "https://api.indexnow.org/indexnow";
const LIVE_HOST = "crazzycars.pk";

/** Only real, public page paths (no API, admin, account, cart, query strings). */
export function indexNowPaths(paths) {
  const out = new Set();
  for (const raw of paths || []) {
    const p = String(raw || "").trim();
    if (!p.startsWith("/") || p.includes("?") || p.includes("[")) continue;
    if (/^\/(api|_next|admin|account|checkout|cart|track-order)(\/|$)/.test(p)) continue;
    out.add(p);
  }
  // A settings save only touches "/" — not worth a ping.
  if (out.size === 1 && out.has("/")) return [];
  return [...out].slice(0, 100);
}

export async function pingIndexNow(paths, { siteUrl, fetchImpl = fetch } = {}) {
  if (String(process.env.INDEXNOW_DISABLED || "") === "1") return { skipped: "disabled" };
  let host;
  try {
    host = new URL(siteUrl).host;
  } catch {
    return { skipped: "no-site" };
  }
  if (host !== LIVE_HOST) return { skipped: "not-live" };
  const list = indexNowPaths(paths);
  if (!list.length) return { skipped: "no-paths" };
  const body = {
    host,
    key: INDEXNOW_KEY,
    keyLocation: `https://${host}/${INDEXNOW_KEY}.txt`,
    urlList: list.map((p) => `https://${host}${p}`),
  };
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 4000);
  try {
    const res = await fetchImpl(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    return { ok: res.ok, status: res.status, count: list.length };
  } catch (e) {
    return { ok: false, error: String(e?.message || e) };
  } finally {
    clearTimeout(t);
  }
}
