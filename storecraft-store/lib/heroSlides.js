/**
 * Homepage banner: the CrazzyCars.pk brand on a dark night stage, with our best sellers
 * (real photos of the products, cut out) taking turns under a spotlight. Products are shown
 * as products only, never "fitted" on a car. Prices are read live (lib/serverHeroSlides.js).
 *
 * New picture? Give it a new file name (v2, v3…): /hero-showcase is cached for 30 days.
 * `w` / `h`: size of the -800 file; `sw`: width of the -480 file (for srcset).
 * `glow`: colour of the spotlight behind the product (its own light colour).
 */
export const HERO_PRODUCTS = [
  { id: "gesture-light", slug: "funny-window-hand-gesture-led-light", name: "Hand Gesture LED Light", w: 533, h: 534, sw: 479, glow: "#ff7a1a" },
  { id: "angel-wings", slug: "universal-angel-wings-led-car-light", name: "Angel Wings LED Light", w: 738, h: 696, sw: 480, glow: "#8fd3ff" },
  { id: "rgb-lights", slug: "toyota-corolla-rgb-dynamic-back-bumper-light", name: "Corolla RGB Bumper Lights", w: 800, h: 305, sw: 480, glow: "#ff2d95" },
  { id: "crystal-knob", slug: "universal-crystal-led-gear-knob-touch-activated-premium-car-shifter", name: "Crystal LED Gear Knob", w: 330, h: 800, sw: 198, glow: "#6fa8ff" },
  { id: "caliper-covers", slug: "car-brembo-style-brake-caliper-covers-universal-fit", name: "Brembo Style Caliper Covers", w: 800, h: 299, sw: 480, glow: "#ff3b3b" },
  { id: "carbon-badge", slug: "toyota-corolla-2009-2026-carbon-steering-monogram-abs", name: "Corolla Carbon Steering Badge", w: 671, h: 457, sw: 480, glow: "#d9dde3" },
];

export const heroProductSrc = (p, size) => `/hero-showcase/${p.id}-v1-${size}.webp`;
export const heroProductSrcSet = (p) => `${heroProductSrc(p, 480)} ${p.sw}w, ${heroProductSrc(p, 800)} ${p.w}w`;
/** How wide the product is drawn: most of a phone, about a third of a computer screen. */
export const HERO_PRODUCT_SIZES = "(max-width: 820px) 70vw, 460px";
