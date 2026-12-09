/**
 * Cart / checkout / order / wishlist rows show a 48–80 px photo, but the saved line
 * `image` is usually the full original (often a 1–7 MB PNG). Use the 400 px copy every
 * /media upload has, and fall back to the original once if that copy is missing.
 */
import { isLocalMedia, localMediaDerivative } from "@/lib/cloudinaryImage";

export function thumbImgProps(src) {
  const original = String(src || "").trim();
  const thumb = original && isLocalMedia(original) ? localMediaDerivative(original, "400") : original;
  return {
    src: thumb || original,
    onError: (e) => {
      const img = e?.currentTarget;
      if (!img || !original || img.dataset.thumbFallback === original) return;
      img.dataset.thumbFallback = original;
      img.src = original;
    },
  };
}
