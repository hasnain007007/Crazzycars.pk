import { createHash } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { getMediaRoot, publicMediaUrl } from "@/lib/mediaStorage";

/** The form shrinks photos to a JPEG before sending; anything bigger or not a JPEG is refused. */
export const REVIEW_PHOTO_MAX_BYTES = 1_500_000;

export function decodeReviewPhoto(dataUrl) {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ""));
  if (!m) return null;
  const buf = Buffer.from(m[1], "base64");
  if (buf.length < 1000 || buf.length > REVIEW_PHOTO_MAX_BYTES) return null;
  // JPEG files start FF D8 FF.
  if (buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) return null;
  return buf;
}

/** Saves the photo under media/reviews/; returns { url, publicId } or null when it can't be stored. */
export async function saveReviewPhoto(dataUrl) {
  const buf = decodeReviewPhoto(dataUrl);
  if (!buf) return null;
  try {
    const name = `${createHash("sha1").update(buf).digest("hex").slice(0, 24)}.jpg`;
    const dir = path.join(getMediaRoot(), "reviews");
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, name), buf);
    return { url: publicMediaUrl(`reviews/${name}`), publicId: `reviews/${name}` };
  } catch (e) {
    console.error("[review] photo not saved:", e?.message || e);
    return null;
  }
}
