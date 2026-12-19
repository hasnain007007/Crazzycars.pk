/** What this phone looked at and searched for. Stays in the browser; only the last product is put in a
 * WhatsApp message started from the contact page, which the customer sees before sending. */
const VIEWED_KEY = "cc_recent_products";
const SEARCH_KEY = "cc_recent_searches";

/** Newest first, no doubles, short list. */
export function addRecent(list, item, { key = (x) => x, max = 10 } = {}) {
  const old = Array.isArray(list) ? list : [];
  const k = String(key(item)).toLowerCase();
  return [item, ...old.filter((x) => String(key(x)).toLowerCase() !== k)].slice(0, max);
}

function read(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode or full storage: simply not remembered */
  }
}

// No price here: it can change after the visit, and an old price must never be shown.
export const readViewed = () => read(VIEWED_KEY).filter((p) => p?.slug && p?.name);
export function rememberViewed({ slug, name, image }) {
  if (slug && name) write(VIEWED_KEY, addRecent(readViewed(), { slug, name, image: image || "" }, { key: (p) => p.slug, max: 11 }));
}

export const readSearches = () => read(SEARCH_KEY).filter((s) => typeof s === "string" && s);
export function rememberSearch(term) {
  const t = String(term || "").trim().slice(0, 60);
  if (t.length >= 2) write(SEARCH_KEY, addRecent(readSearches(), t, { max: 6 }));
}
export const clearSearches = () => write(SEARCH_KEY, []);
