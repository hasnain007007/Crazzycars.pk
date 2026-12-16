/**
 * "See it on your car": which photo of a part is drawn for a product.
 * Every picture in public/try-on is cut out of one of our own product photos.
 * A new picture needs a new file name: phones keep them for 30 days.
 */

/** Where a part goes. One part per place: picking another one replaces it. */
export const TRY_ON_PLACES = [
  { id: "lip", name: "Front splitter" },
  { id: "sill", name: "Side skirts" },
  { id: "mirror", name: "Mirror covers" },
  { id: "louver", name: "Window louvers" },
  { id: "handle", name: "Door handles" },
  { id: "rear", name: "Rear splitter" },
];

/**
 * w, h: picture size. face: which way the car points when the picture is used as it is (box parts),
 * or which end of the car the left edge belongs to (long parts are all stored far end / front first).
 */
export const TRY_ON_PARTS = {
  "lip-batman": { place: "lip", w: 900, h: 235 },
  "lip-smooth": { place: "lip", w: 900, h: 161 },
  "lip-red": { place: "lip", w: 900, h: 186 },
  "lip-white": { place: "lip", w: 900, h: 186 },
  "lip-winged": { place: "lip", w: 900, h: 132 },
  "lip-finned": { place: "lip", w: 900, h: 162 },
  "sill-carbon": { place: "sill", w: 900, h: 174 },
  "sill-black": { place: "sill", w: 900, h: 64 },
  "sill-red": { place: "sill", w: 900, h: 79 },
  "rear-batman": { place: "rear", w: 700, h: 283 },
  "rear-cut": { place: "rear", w: 700, h: 173 },
  "rear-simple": { place: "rear", w: 700, h: 190 },
  "mirror-batman": { place: "mirror", w: 255, h: 192, face: "r" },
  "mirror-carbon": { place: "mirror", w: 581, h: 336, face: "l" },
  "mirror-black": { place: "mirror", w: 473, h: 260, face: "l" },
  "louver-slats": { place: "louver", w: 465, h: 405, face: "l" },
  "louver-sport": { place: "louver", w: 241, h: 180, face: "r" },
  "louver-wing": { place: "louver", w: 353, h: 339, face: "l" },
  "handle-carbon": { place: "handle", w: 221, h: 54, face: "l" },
};

export const partPicture = (id) => (Object.hasOwn(TRY_ON_PARTS, id) ? `/try-on/${id}.webp` : "");

/** The part picture for a product, or "" when we have none that would be honest to show. */
export function tryOnPartFor(product) {
  const t = `${product?.name || ""} ${String(product?.slug || "").replace(/-/g, " ")}`.toLowerCase();
  if (/body kit|indicator|brake|\blights?\b|\blamps?\b|\bled\b|interior|sticker/.test(t)) return "";

  if (/mirror/.test(t)) {
    if (!/cover/.test(t)) return "";
    if (/\bh6\b|\baqua\b|\braize\b|\bvitz\b/.test(t)) return "mirror-black";
    return /batman/.test(t) ? "mirror-batman" : /carbon/.test(t) ? "mirror-carbon" : "mirror-black";
  }
  if (/quarter/.test(t) && /window|louver/.test(t)) {
    if (/\byaris\b|city/.test(t)) return "louver-slats";
    return /rebirth|reborn/.test(t) ? "louver-wing" : "louver-sport";
  }
  if (/door handle/.test(t)) return /carbon/.test(t) ? "handle-carbon" : "";
  if (/side skirt|side splitter/.test(t)) {
    if (/\bred\b/.test(t)) return "sill-red";
    return /carbon/.test(t) ? "sill-carbon" : "sill-black";
  }
  if (/rear|back bumper/.test(t) && /splitter|\blip\b/.test(t)) {
    if (/trunk|spoiler|diffuser/.test(t)) return "";
    return /batman/.test(t) ? "rear-batman" : /cut style/.test(t) ? "rear-cut" : "rear-simple";
  }
  if (/front/.test(t) && /splitter|\blip\b|spike/.test(t)) {
    if (/canard 1\s?pcs/.test(t)) return "";
    if (/white/.test(t)) return "lip-white";
    if (/\bred\b/.test(t)) return "lip-red";
    if (/winged|\bd5\b/.test(t)) return "lip-winged";
    if (/finned|spike/.test(t)) return "lip-finned";
    return /batman/.test(t) ? "lip-batman" : "lip-smooth";
  }
  return "";
}
