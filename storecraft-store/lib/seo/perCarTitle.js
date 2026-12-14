/**
 * Per-car PDP title / H1 for full-SEO style families (Batman carbon).
 * Pattern: "{Make} {Model} {Generation} {Item} {Years} Price in Pakistan"
 * H1 drops "Price in Pakistan" and uses parentheses for years.
 */
import { CAR_TIER_MATCHES } from "../../config/carTiers.js";
import { carSlugFromProductSlug, isFullSeoStyle, resolveStyleKey } from "./carTierPolicy.js";
import { styleKeyFromSlug } from "../styleFamily.mjs";

const STYLE_ITEM_LABEL = Object.freeze({
  "carbon-look-batman-front-splitter": "Carbon-look Batman Front Splitter",
  "carbon-look-batman-rear-splitter-pair": "Carbon-look Batman Rear Splitter",
  "carbon-look-side-skirts": "Carbon-look Side Skirts",
});

const SLUG_META = new Map(
  CAR_TIER_MATCHES.map((r) => [
    r.primaryCarSlug,
    {
      label: r.label,
      // Derive make/model/years from label when possible.
      raw: r.label,
    },
  ])
);

/** @param {string} primaryCarSlug */
function carPartsFromSlug(primaryCarSlug, product) {
  const vehicles = Array.isArray(product?.compatibleVehicles) ? product.compatibleVehicles : [];
  const v = vehicles.find((x) => String(x?.slug || "").toLowerCase() === primaryCarSlug) || vehicles[0];
  if (v && typeof v === "object") {
    const make = String(v.make || "").trim();
    const model = String(v.model || "").trim();
    const gen = String(v.generation || v.displayName || "").trim();
    const from = v.yearFrom;
    const to = v.yearTo == null ? "Present" : v.yearTo;
    const years =
      from != null ? `${from}–${to}` : "";
    return { make, model, generation: gen, years };
  }
  const meta = SLUG_META.get(primaryCarSlug);
  if (meta?.raw) {
    // e.g. "Honda Civic X 2016-2021" / "Suzuki Alto 2019+"
    const m = meta.raw.match(
      /^(Honda|Toyota|Suzuki|Hyundai|Kia|Haval|Deepal|Jaecoo|Changan|MG|Nissan)\s+(.+?)\s+(\d{4}.+)$/i
    );
    if (m) {
      return { make: m[1], model: m[2], generation: "", years: m[3].replace(/-/g, "–") };
    }
    return { make: "", model: meta.raw, generation: "", years: "" };
  }
  return { make: "", model: "", generation: "", years: "" };
}

function itemLabel(styleKey, productName) {
  if (STYLE_ITEM_LABEL[styleKey]) return STYLE_ITEM_LABEL[styleKey];
  const name = String(productName || "").replace(/·/g, " ").trim();
  // Drop leading car chunk if present.
  return name.replace(/^[^-–]+[-–]\s*/, "").trim() || name || "Car Accessory";
}

/**
 * @returns {{ title: string, h1: string } | null} null = use existing title logic
 */
export function buildPerCarTitleH1(product) {
  const slug = String(product?.slug || "").trim();
  const styleKey = resolveStyleKey(slug) || styleKeyFromSlug(slug);
  if (!isFullSeoStyle(styleKey)) return null;
  const carSlug =
    String(product?.primaryCarSlug || "").trim().toLowerCase() || carSlugFromProductSlug(slug);
  if (!carSlug) return null;

  const { make, model, generation, years } = carPartsFromSlug(carSlug, product);
  const item = itemLabel(styleKey, product?.name);
  const carBits = [make, model, generation].filter(Boolean);
  // Avoid "Civic Civic X"
  const carLabel = carBits
    .filter((b, i, arr) => {
      if (i === 0) return true;
      const prev = arr[i - 1].toLowerCase();
      return !b.toLowerCase().startsWith(prev) && !prev.includes(b.toLowerCase());
    })
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

  const yearsClean = String(years || "").replace(/-/g, "–").trim();
  const suffix = " Price in Pakistan";
  const max = 65;
  const build = (car, it) =>
    `${[car, it, yearsClean].filter(Boolean).join(" ")}${suffix}`.replace(/\s+/g, " ").trim();

  let shortItem = item;
  let title = build(carLabel, shortItem);
  if (title.length > max) {
    // Drop generation nicknames from the car label first.
    title = build([make, model].filter(Boolean).join(" "), shortItem);
  }
  if (title.length > max) {
    // Shorten item: drop "Carbon-look " then "Batman ".
    shortItem = shortItem.replace(/^Carbon-look\s+/i, "").replace(/^Batman\s+/i, "Batman ");
    title = build([make, model].filter(Boolean).join(" "), shortItem);
  }
  if (title.length > max) {
    const budget = max - suffix.length;
    const core = [make, model, shortItem, yearsClean].filter(Boolean).join(" ");
    title = `${core.slice(0, budget).replace(/\s+\S*$/, "").trim()}${suffix}`;
  }

  const h1 = yearsClean
    ? `${carLabel} ${item} (${yearsClean})`.replace(/\s+/g, " ").trim()
    : `${carLabel} ${item}`.replace(/\s+/g, " ").trim();

  return { title, h1 };
}
