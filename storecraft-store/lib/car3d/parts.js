/**
 * The parts a shopper can tap on the 3D show car, and where the camera goes for each.
 * No three.js here: this file is also used by the server (links) and the product page.
 *
 * cam: [yaw°, pitch°, distance]. yaw 0 = straight at the nose, 90 = the car's left side, 180 = the tail.
 * place: how the product page names the spot.
 * at:  point the camera looks at, in metres (x left, y up, z forward).
 * dot: where the tap point sits on the car.
 * wide: how much further back the camera stays on the computer banner, where text sits beside the car.
 */
export const CAR_PARTS = [
  { id: "lights", label: "LED lights", place: "Front lights", shop: "Shop LED headlights", href: "/categories/led-headlights-bulbs", cam: [27, 7, 4.4], at: [0.35, 0.56, 1.7], dot: [0.64, 0.68, 2.06] },
  { id: "splitter", label: "Splitter & skirts", place: "Bumper and side skirts", shop: "Shop splitters & side skirts", href: "/categories/splitters-side-skirts", cam: [52, 5, 5.2], at: [0.5, 0.42, 0.8], dot: [0.94, 0.24, 0.1] },
  { id: "mirrors", label: "Mirror covers", place: "Side mirrors", shop: "Shop side mirror covers", href: "/categories/side-mirror-covers", cam: [42, 10, 3.2], at: [0.85, 0.93, 0.7], wide: 1.85, dot: [1.0, 1.02, 0.72] },
  { id: "spoiler", label: "Spoiler", place: "Boot and rear bumper", shop: "Shop spoilers & diffusers", href: "/categories/spoilers-diffusers", cam: [150, 15, 4.9], at: [0.05, 0.82, -1.5], dot: [0.4, 1.1, -2.16] },
  { id: "cabin", label: "Cabin glow", place: "Inside the cabin", shop: "Shop interior lights", href: "/categories/interior-lights", cam: [24, 22, 3.5], at: [0.05, 0.94, 0.4], wide: 1.75, dot: [0.45, 1.2, 0.5] },
];

/** More places on the car, only used on product pages ("Where it goes on the car"). */
export const CAR_SPOTS = [
  { id: "tail", label: "Tail lights", place: "Tail lights", cam: [154, 10, 3.9], at: [0.3, 0.78, -1.8], dot: [0.66, 0.86, -2.08] },
  { id: "side", label: "Doors & windows", place: "Doors and windows", cam: [86, 8, 5.0], at: [0.6, 0.78, -0.1], dot: [0.92, 0.88, 0.02] },
  { id: "wheels", label: "Wheels & brakes", place: "Wheels and brakes", cam: [64, 7, 3.6], at: [0.8, 0.4, 1.37], dot: [0.95, 0.36, 1.37] },
  { id: "glow", label: "Underglow", place: "Under the car", cam: [58, 6, 7.0], at: [0.1, 0.5, 0], dot: [0.92, 0.18, 0] },
];
export const ALL_SPOTS = [...CAR_PARTS, ...CAR_SPOTS];

/** Paint and LED colours offered on the banner. `hex` is also the swatch colour. */
export const CAR_PAINTS = [
  { id: "white", label: "White", hex: "#eef0f2" },
  { id: "red", label: "Red", hex: "#b3111a" },
  { id: "graphite", label: "Graphite", hex: "#3a3f46" },
  { id: "blue", label: "Blue", hex: "#12408f" },
];
export const CAR_GLOWS = [
  { id: "red", label: "Red", hex: "#ff1f2d" },
  { id: "blue", label: "Blue", hex: "#2a6bff" },
  { id: "purple", label: "Purple", hex: "#a034ff" },
  { id: "amber", label: "Amber", hex: "#ff8a1f" },
];

/** Category pages: where the show car looks. Categories not listed here show their own photo instead. */
export const CATEGORY_SPOTS = {
  exterior: "splitter",
  "body-kits-extensions": "splitter",
  "splitters-side-skirts": "splitter",
  "spoilers-diffusers": "spoiler",
  "side-mirror-covers": "mirrors",
  "led-indicator-lights": "mirrors",
  "carbon-fiber": "mirrors",
  "led-lighting": "lights",
  "led-headlights-bulbs": "lights",
  "fog-lamps-drl-covers": "lights",
  "backlights-tail-lamps": "tail",
  "rear-reflectors": "tail",
  "door-handle-covers": "side",
  "quarter-window-louvers": "side",
  "fender-light": "side",
  "door-guards": "side",
  interior: "cabin",
  "interior-lights": "cabin",
  "steering-wheel-covers": "cabin",
  "multimedia-steering-controls": "cabin",
  "shift-knob-accessories": "cabin",
  "arm-rests-console-boxes": "cabin",
  "seat-covers": "cabin",
};

/** Things that are not fitted to one place on a car: no "where it goes" for these, whatever else the name says. */
const NOT_ON_CAR =
  /\b(perfume|air freshener|fragrance|hanging|showpiece|decoration|ornament|humidifier|seat belt|figure|sticker|keychain|key (cover|case|chain)|bundle|deal pack|bike|motor ?cycle|polish|shampoo|wax|cleaner|compressor|inflator|charger|(phone|mobile) holder|umbrella|sun ?shade|mat|mats|cover for car|car cover|top cover|projector \(red\)|galaxy|camera|monogram|emblem|logo|jack|vacuum|interior and exterior|horn|air press|hand ?brake|bumper replacement)\b/i;

/** Product name → the place on the car to show. The first match wins, so order matters. */
const PART_RULES = [
  ["mirrors", /\bside mirror|\bmirror cover/i],
  ["glow", /\bunder ?glow|\bunder ?body (kit|light|led)/i],
  ["tail", /\b(tail ?lights?|tail ?lamps?|back lamps?|rear lamps?|back bumper (light|.*drl)|rear bumper (reflector|led|lights?|brake lamp)|rear windshield light|back light)/i],
  ["spoiler", /\b(spoiler|diffuser|duck ?tail)\b/i],
  ["splitter", /\b(splitter|side skirts?|bumper lip|canards?|body ?kit)\b/i],
  ["lights", /\b(head ?lights?|head ?lamps?|fog (lights?|lamps?)|drl|(front|projector) lights?)\b/i],
  ["wheels", /\b(caliper|wheel (cap|cover|spacer|nut)s?|lug nuts?|rims?|alloy)\b/i],
  ["side", /\b(door handles? covers?|window quarter|quarter (louver|window|glass)|window louver|side markers?|fender (indicator|vent|light)|fender)\b/i],
  ["cabin", /\b(ambient|atmosphere light|footwell|steering|gear (knob|shift|shifter|panel|lever|box)|shift knob|dashboard|ac vent|armrest|console|cup ?holder trim|cluster trim|door panel trims?|inner door|interior (door handle|trim)|window switch|power window|reading light|seat covers?|sill plates?|roof star)\b/i],
];

/** Which part of the car this product belongs to, or null when we cannot say for sure. */
export function carPartFor(product) {
  const name = String(product?.name || "").replace(/[-–—]/g, " ").replace(/\s+/g, " ");
  if (!name || NOT_ON_CAR.test(name)) return null;
  // "Interior Door Handle …" and steering wheel covers belong to the cabin, not the doors or the wheels.
  if (/\b(interior|steering)\b/i.test(name)) return "cabin";
  return PART_RULES.find(([, re]) => re.test(name))?.[0] || null;
}
