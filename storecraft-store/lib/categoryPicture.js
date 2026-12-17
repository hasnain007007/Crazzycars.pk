/**
 * Our own product photo for a category that has no picture in the admin panel yet.
 * A picture added in the admin panel is always used instead.
 */
const OWN_PICTURES = {
  "door-handle-covers": {
    url: "/media/products/honda-civic-x-2016-2021-carbon-door-handle-cover-full-set-main-360a9cf720.webp",
    altText: "Carbon style door handle covers, fitted on a car and as a full set",
  },
  "fog-lamps-drl-covers": {
    url: "/media/products/honda-civic-front-bumper-turn-signal-drl-2016-2020-main-fdc2f34d05.webp",
    altText: "Fog lamp DRL covers, lit on a Honda Civic and as a pair",
  },
  // Cut from our Honda Civic X key cover photos: the full ones are mostly text, unreadable this small.
  "key-covers-key-chains": {
    url: "/category-photos/key-covers.webp",
    altText: "Blue, black and brown leather key covers with key rings",
  },
};

/** @param {string} slug @param {string | { url?: string } | null | undefined} image */
export function categoryPicture(slug, image) {
  const url = typeof image === "string" ? image : image?.url;
  return url ? image : OWN_PICTURES[slug] || image;
}
