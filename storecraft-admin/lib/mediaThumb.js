/**
 * Admin lists show photos at 36–80 px, but were loading the full original (often a
 * 1–7 MB PNG): the Products page pulled ~80 MB for 50 rows. Every /media upload in
 * these folders gets a 400 px `-400.webp` copy beside it (mediaStorage), so lists use
 * that and fall back to the original only if the copy is missing.
 */
const MEDIA_RE = /^((?:https?:\/\/[^/?#]+)?\/media\/(?:products|categories|uploads|blogs|vehicles|cars|brand)\/[^?#]+?)\.(webp|jpe?g|png|gif|avif)(?:[?#].*)?$/i;
const DERIV_RE = /-(400|800|1200|sm|full)$/i;

/**
 * `/media/products/x.png` → `/media/products/x-400.webp`; anything else unchanged.
 * size 800 (larger previews) exists for product photos only; others get the 400 copy.
 */
export function mediaThumb(url, size = 400) {
  const s = String(url || "").trim();
  const m = s.match(MEDIA_RE);
  if (!m || DERIV_RE.test(m[1])) return s;
  const use800 = size === 800 && /\/media\/products\//i.test(m[1]);
  return `${m[1]}-${use800 ? 800 : 400}.webp`;
}

/** onError for a thumb <img>: swap once to the original, then stop. */
export function thumbFallback(original) {
  return (e) => {
    const img = e?.currentTarget || e?.target;
    // Keyed by original so a row that later shows a different photo can fall back again.
    if (!img || !original || img.dataset.thumbFallback === original) return;
    img.dataset.thumbFallback = original;
    img.src = original;
  };
}

/** Spread onto an <img> / next/image: `<img {...thumbProps(url)} />`. */
export function thumbProps(url, size = 400) {
  const original = String(url || "").trim();
  return { src: mediaThumb(original, size), onError: thumbFallback(original) };
}
