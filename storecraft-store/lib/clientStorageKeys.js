/**
 * Browser storage keys + change events for wishlist / compare.
 * New crazzycars_* names; still read + clear legacy sialkot_* keys once.
 */

export const WISHLIST_KEY = "crazzycars_wishlist";
export const LEGACY_WISHLIST_KEY = "sialkot_wishlist";
export const WISHLIST_CHANGE_EVENT = "crazzycars-wishlist-change";
export const LEGACY_WISHLIST_CHANGE_EVENT = "sialkot-wishlist-change";

export const COMPARE_KEY = "crazzycars_compare";
export const LEGACY_COMPARE_KEY = "sialkot_compare";
export const COMPARE_CHANGE_EVENT = "crazzycars-compare-change";
export const LEGACY_COMPARE_CHANGE_EVENT = "sialkot-compare-change";

export function readJsonStorage(primaryKey, legacyKey) {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(primaryKey) ?? localStorage.getItem(legacyKey);
    if (raw == null) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function writeJsonStorage(primaryKey, legacyKey, value) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(primaryKey, JSON.stringify(value));
    if (legacyKey) localStorage.removeItem(legacyKey);
  } catch {
    /* ignore quota / private mode */
  }
}

export function dispatchDualEvent(primaryEvent, legacyEvent) {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new Event(primaryEvent));
    if (legacyEvent) window.dispatchEvent(new Event(legacyEvent));
  } catch {
    /* ignore */
  }
}

export function listenDualEvent(primaryEvent, legacyEvent, handler) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(primaryEvent, handler);
  if (legacyEvent) window.addEventListener(legacyEvent, handler);
  return () => {
    window.removeEventListener(primaryEvent, handler);
    if (legacyEvent) window.removeEventListener(legacyEvent, handler);
  };
}
