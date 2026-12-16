/** Things that are not fitted to one place on a car: no "goes on" line for these, whatever else the name says. */
const NOT_ON_CAR =
  /\b(perfume|air freshener|fragrance|hanging|showpiece|decoration|ornament|humidifier|seat belt|figure|sticker|keychain|key (cover|case|chain)|bundle|deal pack|bike|motor ?cycle|polish|shampoo|wax|cleaner|compressor|inflator|charger|(phone|mobile) holder|umbrella|sun ?shade|mat|mats|cover for car|car cover|top cover|projector \(red\)|galaxy|camera|monogram|emblem|logo|jack|vacuum|interior and exterior|horn|air press|hand ?brake|bumper replacement)\b/i;

/** Product name → where on the car it goes. The first match wins, so order matters. */
const PLACE_RULES = [
  ["Side mirrors", /\bside mirror|\bmirror cover/i],
  ["Under the car", /\bunder ?glow|\bunder ?body (kit|light|led)/i],
  ["Tail lights", /\b(tail ?lights?|tail ?lamps?|back lamps?|rear lamps?|back bumper (light|.*drl)|rear bumper (reflector|led|lights?|brake lamp)|rear windshield light|back light)/i],
  ["Boot and rear bumper", /\b(spoiler|diffuser|duck ?tail)\b/i],
  ["Bumper and side skirts", /\b(splitter|side skirts?|bumper lip|canards?|body ?kit)\b/i],
  ["Front lights", /\b(head ?lights?|head ?lamps?|fog (lights?|lamps?)|drl|(front|projector) lights?)\b/i],
  ["Wheels and brakes", /\b(caliper|wheel (cap|cover|spacer|nut)s?|lug nuts?|rims?|alloy)\b/i],
  ["Doors and windows", /\b(door handles? covers?|window quarter|quarter (louver|window|glass)|window louver|side markers?|fender (indicator|vent|light)|fender)\b/i],
  ["Inside the cabin", /\b(ambient|atmosphere light|footwell|steering|gear (knob|shift|shifter|panel|lever|box)|shift knob|dashboard|ac vent|armrest|console|cup ?holder trim|cluster trim|door panel trims?|inner door|interior (door handle|trim)|window switch|power window|reading light|seat covers?|sill plates?|roof star)\b/i],
];

/** Where this product goes on the car ("Side mirrors"), or "" when we cannot say for sure. */
export function carPlaceFor(product) {
  const name = String(product?.name || "").replace(/[-–—]/g, " ").replace(/\s+/g, " ");
  if (!name || NOT_ON_CAR.test(name)) return "";
  // "Interior Door Handle …" and steering wheel covers belong to the cabin, not the doors or the wheels.
  if (/\b(interior|steering)\b/i.test(name)) return "Inside the cabin";
  return PLACE_RULES.find(([, re]) => re.test(name))?.[0] || "";
}
