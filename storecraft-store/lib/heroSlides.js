/**
 * Homepage banner slides: the CrazzyCars.pk brand. Each slide is one message about the shop,
 * a real car photo (repainted silver, lib/realCars.js) and the page that goes with it.
 * No product is shown "fitted" on a car: the cars are only the stage.
 * `{prepaid}` in a line is replaced with the live prepaid discount (components/home/BrandHero.jsx).
 */
export const HERO_SLIDES = [
  {
    id: "brand",
    tab: "CrazzyCars.pk",
    word: ["Crazzy", "Cars.pk"],
    tone: "red",
    entry: "drive",
    line: "Car accessories for the cars Pakistan drives. From our shop in Gujranwala to your door, anywhere in Pakistan.",
    cta: { label: "Shop all accessories", href: "/shop" },
    more: { label: "See today's deals", href: "/sale" },
    car: { slug: "honda-civic-x-2016-2021", name: "Honda Civic X" },
  },
  {
    id: "slogan",
    tab: "Our promise",
    word: ["Gaari Wohi,", "Andaz Naya."],
    tone: "night",
    entry: "drive",
    line: "Same car, new look. Splitters, lights, carbon and interior parts that change how your car looks and feels.",
    cta: { label: "Browse categories", href: "/categories" },
    more: { label: "Our story", href: "/about" },
    car: { slug: "toyota-corolla-e170-2014-2026", name: "Toyota Corolla" },
  },
  {
    id: "your-car",
    tab: "Your car",
    word: ["Shop by", "your car"],
    tone: "silver",
    entry: "drive",
    line: "Pick your car and see only the parts listed for it: Civic, Corolla, City, Alto, Cultus, Swift and many more.",
    cta: { label: "Find my car", href: "/cars" },
    more: { label: "Not sure? Ask on WhatsApp", href: "/contact" },
    car: { slug: "honda-city-2021-present", name: "Honda City" },
  },
  {
    id: "cod",
    tab: "Cash on Delivery",
    word: ["Cash on", "Delivery"],
    tone: "night",
    entry: "drive",
    line: "Pay when your parcel arrives, after a small booking amount. Or pay in full and save {prepaid}%.",
    cta: { label: "How COD works", href: "/cash-on-delivery" },
    more: { label: "Booking amounts", href: "/advance-payment" },
    car: { slug: "suzuki-alto-2020-present", name: "Suzuki Alto" },
  },
];

/** The car is the biggest picture in the banner: most of a phone, about half a computer screen. */
export const HERO_CAR_SIZES = "(max-width: 820px) 92vw, 820px";
