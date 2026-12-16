/**
 * Real photographs of the cars people drive in Pakistan (public/real-cars). No computer-made cars.
 * <slug>.webp      the car on plain light grey, 640 x 640: shop by car, car lists, share data
 * cut/<slug>.webp  the car alone, see-through background, 960 px wide: banners and product pages
 * small/           the same at 360 px, for the shop by car row
 * banner/          the homepage banner cars, 1500 and 820 px wide, plus a thumbnail
 * Every photo has a free licence; who took it is in lib/realCarCredits.js (shown on /photo-credits).
 */

/** Car page slug -> height in px of its 960 px wide cut-out. */
export const REAL_CAR_CUT_HEIGHT = {
  "honda-civic-x-2016-2021": 526,
  "toyota-corolla-e170-2014-2026": 542,
  "honda-city-2021-present": 536,
  "suzuki-alto-2020-present": 581,
  "suzuki-cultus-2017-present": 578,
  "kia-sportage-2019-2024": 567,
  "honda-civic-11th-gen-2022-present": 481,
  "toyota-corolla-e140-2009-2014": 581,
  "suzuki-swift-2018-2024": 607,
  "suzuki-swift-2025-present": 621,
  "toyota-yaris-2020-present": 565,
  "toyota-vitz-2012-present": 727,
  "toyota-aqua-2012-present": 529,
  "honda-vezel-2013-2018": 516,
  "toyota-fortuner-2020-present": 613,
  "toyota-hilux-revo-2016-present": 573,
  "haval-h6-2021-present": 562,
  "hyundai-tucson-2020-2024": 562,
  "hyundai-elantra-2020-2024": 495,
  "hyundai-elantra-hybrid-2025-present": 573,
  "mg-hs-2020-2025": 646,
  "honda-civic-rebirth-2012-2016": 502,
  "honda-civic-reborn-2006-2012": 481,
  "honda-city-classic-2009-2020": 538,
  "honda-brv-2017-present": 552,
  "kia-picanto-2019-present": 562,
  "kia-stonic-2021-present": 475,
  "kia-sorento-2021-2024": 580,
  "changan-alsvin-2021-present": 607,
  "toyota-corolla-cross-2020-present": 615,
  "toyota-yaris-cross-2020-present": 653,
  "toyota-raize-2019-present": 532,
  "toyota-prius-2016-2022": 488,
  "toyota-prius-2009-2015": 638,
  "toyota-prius-2004-2009": 607,
  "haval-jolion-hev-2024-present": 738,
  "byd-atto3-2025-present": 544,
  "byd-atto2-2025-present": 569,
  "toyota-corolla-e120-2002-2008": 626,
  "suzuki-liana-2006-2014": 569,
  "honda-vezel-2020-2026": 526,
  "hyundai-sonata-2020-2024": 397,
  "proton-x70-2020-present": 576,
  "chery-tiggo4pro-2022-present": 593,
  "chery-tiggo8pro-2022-present": 645,
  "dfsk-glory-580-2018-present": 587,
  "nissan-note-2012-present": 586,
  "baic-bj40-2020-present": 620,
  "deepal-s05-2024-present": 451,
  "jaecoo-j7-shsp-premium-2025-present": 645,
  "jaecoo-j5-hev-premium-2026": 669,
  "jetour-t2-2024-present": 621,
  "jetour-t1-2024-present": 573,
  "toyota-mark-x-2004-1-genx120": 570,
  "toyota-prado-2009-2023": 567,
  "toyota-axio-2014-2022": 606,
  "toyota-passo-2016-2022": 862,
  "audi-a4-2008-present": 491,
  "audi-a5-2008-present": 468,
  "mercedes-benz-e-class-2009-present": 446,
  "honda-civic-es-2001-2005": 494,
  "changan-oshanx7-2022-present": 569,
  "suzuki-wagonr-2014-present": 750,
  "byd-shark6-2025-present": 621,
  "honda-fit-gp5-2013-2017": 576,
  "hyundai-tucson-hybrid-2025-present": 624,
  "hyundai-sonata-n-line-2021-present": 840,
  "suzuki-swift-2010-2021": 524,
  "kia-sorento-um-third-generation": 580,
  "hyundai-elantra-ad-2016-2020": 495,
  "hyundai-santa-fe-hybrid-tm-facelift": 496,
};

/** Same, for the photos taken from behind (cut/<slug>-rear.webp). */
export const REAL_CAR_REAR_HEIGHT = {
  "honda-civic-x-2016-2021": 685,
  "kia-sportage-2019-2024": 591,
};

/**
 * Homepage banner cars, most common first.
 * face: which way the car points in its photo (l/r); it always drives in nose first.
 * h: height of the 1500 px wide picture. by: photo credit under the car.
 */
export const BANNER_CARS = [
  {"id": "civic-x", "name": "Civic X", "full": "Honda Civic X", "word": "CIVIC X", "slug": "honda-civic-x-2016-2021", "face": "l", "h": 822, "by": "Tokumeigakarinoaoshima", "licence": "CC BY-SA 4.0"},
  {"id": "corolla", "name": "Corolla", "full": "Toyota Corolla", "word": "COROLLA", "slug": "toyota-corolla-e170-2014-2026", "face": "r", "h": 845, "by": "Celica21gtfour", "licence": "CC BY-SA 4.0"},
  {"id": "city", "name": "City", "full": "Honda City", "word": "CITY", "slug": "honda-city-2021-present", "face": "l", "h": 839, "by": "オーバードライブ83", "licence": "CC BY-SA 4.0"},
  {"id": "alto", "name": "Alto", "full": "Suzuki Alto", "word": "ALTO", "slug": "suzuki-alto-2020-present", "face": "r", "h": 910, "by": "Mr.choppers", "licence": "CC BY-SA 3.0"},
  {"id": "cultus", "name": "Cultus", "full": "Suzuki Cultus", "word": "CULTUS", "slug": "suzuki-cultus-2017-present", "face": "r", "h": 907, "by": "M 93", "licence": "CC BY-SA 3.0"},
  {"id": "swift", "name": "Swift", "full": "Suzuki Swift", "word": "SWIFT", "slug": "suzuki-swift-2018-2024", "face": "l", "h": 950, "by": "Jakub 'flyz1' Maciejewski", "licence": "CC BY-SA 3.0"},
  {"id": "sportage", "name": "Sportage", "full": "Kia Sportage", "word": "SPORTAGE", "slug": "kia-sportage-2019-2024", "face": "r", "h": 885, "by": "EurovisionNim", "licence": "CC BY-SA 4.0"},
  {"id": "fortuner", "name": "Fortuner", "full": "Toyota Fortuner", "word": "FORTUNER", "slug": "toyota-fortuner-2020-present", "face": "r", "h": 959, "by": "Ethan Llamas", "licence": "CC BY-SA 4.0"},
];

/**
 * Category banner: which real car stands in it. rear: the photo from behind.
 * Only parts on the outside of the car; every other category shows its own product photo.
 */
export const CATEGORY_CARS = {
  exterior: { slug: "honda-civic-x-2016-2021" },
  "body-kits-extensions": { slug: "honda-civic-11th-gen-2022-present" },
  "splitters-side-skirts": { slug: "toyota-corolla-e140-2009-2014" },
  "spoilers-diffusers": { slug: "honda-civic-x-2016-2021", rear: true },
  "side-mirror-covers": { slug: "honda-city-2021-present" },
  "led-indicator-lights": { slug: "kia-sportage-2019-2024" },
  "carbon-fiber": { slug: "honda-civic-x-2016-2021" },
  "led-lighting": { slug: "toyota-corolla-e170-2014-2026" },
  "led-headlights-bulbs": { slug: "toyota-corolla-e170-2014-2026" },
  "fog-lamps-drl-covers": { slug: "honda-city-2021-present" },
  "backlights-tail-lamps": { slug: "honda-civic-x-2016-2021", rear: true },
  "rear-reflectors": { slug: "kia-sportage-2019-2024", rear: true },
  "door-handle-covers": { slug: "toyota-yaris-2020-present" },
  "quarter-window-louvers": { slug: "honda-civic-reborn-2006-2012" },
  "fender-light": { slug: "honda-civic-rebirth-2012-2016" },
  "door-guards": { slug: "suzuki-alto-2020-present" },
};

const clean = (slug) => String(slug || "").trim().toLowerCase();

/** Square photo of this exact car, or "" when we have no real one. */
export function realCarPhoto(slug) {
  const s = clean(slug);
  return Object.hasOwn(REAL_CAR_CUT_HEIGHT, s) ? `/real-cars/${s}.webp` : "";
}

/** The car on its own (see-through background), or null. */
export function realCarCutout(slug, rear = false) {
  const s = clean(slug);
  const list = rear ? REAL_CAR_REAR_HEIGHT : REAL_CAR_CUT_HEIGHT;
  if (!Object.hasOwn(list, s)) return null;
  // small (360 px) is for the turntables; there is none for photos from behind.
  return { src: `/real-cars/cut/${s}${rear ? "-rear" : ""}.webp`, small: rear ? "" : `/real-cars/small/${s}.webp`, width: 960, height: list[s] };
}

/** Banner picture sizes. The preload in app/page.jsx uses the same, so phones load the car only once. */
export const BANNER_SIZES = "(min-width: 1024px) 750px, 92vw";
export const bannerSrcSet = (car) => `/real-cars/banner/${car.id}-820.webp 820w, /real-cars/banner/${car.id}-1500.webp 1500w`;
