/**
 * Catalogue search matcher (no database, no React — see catalogSearchServer.js for the glue).
 *
 * Why this replaced the $text + "any word" search on listings: one matching word was enough to
 * be listed, so "seat cover" led with key covers and "dash cam" found a Jetour *Dash*ing, while
 * "carola" found nothing at all. Rules here:
 *   - every word must match, on whole words ("dash" never matches "Dashing")
 *   - a word the catalogue has never seen is spell-corrected against the catalogue's own words
 *   - two-word products ("seat cover") must match as a pair, not word by word
 *   - if nothing matches fully, the closest parts are returned and labelled as such
 *   - a product the shop does not stock returns nothing, so the page can say so honestly
 */
import { aliasTextForProductDoc } from "./seo/generationAliases.js";

/** Written as one word by some shoppers and two by others; both sides are split the same way. */
const COMPOUNDS = {
  headlight: "head light",
  headlights: "head light",
  headlamp: "head light",
  headlamps: "head light",
  taillight: "tail light",
  taillights: "tail light",
  taillamp: "tail light",
  backlight: "back light",
  backlights: "back light",
  foglight: "fog light",
  foglights: "fog light",
  foglamp: "fog light",
  foglamps: "fog light",
  bodykit: "body kit",
  bodykits: "body kit",
  keycover: "key cover",
  keycovers: "key cover",
  keychain: "key chain",
  keychains: "key chain",
  floormat: "floor mat",
  floormats: "floor mat",
  seatcover: "seat cover",
  seatcovers: "seat cover",
  dashcam: "dash cam",
  dashcams: "dash cam",
  sunshade: "sun shade",
  sunshades: "sun shade",
  wagonr: "wagon r",
};

/** One-way-safe equivalents, in stemmed form. */
const SYNONYMS = {
  light: ["lamp"],
  lamp: ["light"],
  grill: ["grille"],
  grille: ["grill"],
  indicator: ["signal", "flasher"],
  signal: ["indicator"],
  flasher: ["indicator"],
  perfume: ["freshener", "fragrance"],
  freshener: ["perfume", "fragrance"],
  fragrance: ["perfume", "freshener"],
  dash: ["dashboard"],
  dashboard: ["dash"],
  wing: ["spoiler"],
  logo: ["emblem"],
  emblem: ["logo"],
  centre: ["center"],
  center: ["centre"],
  fibre: ["fiber", "fibreglass"],
  fiber: ["fibre"],
  louver: ["louvre"],
  louvre: ["louver"],
  shade: ["curtain"],
  curtain: ["shade"],
  armrest: ["console"],
};

/** Words that carry no search intent on this shop. */
const STOPWORDS = new Set(
  "a an the for of and or with to in on at by from into my new model car cars auto automobile vehicle pakistan pk price prices rate online buy best cheap sale accessories accessory part parts item items crazzycars present".split(" ")
);

/** Nice to match, never required. */
const OPTIONAL = new Set("set pcs pc piece pair style universal type look original genuine".split(" ").map(stem));

/** On their own these do not say what the shopper wants. */
const DESCRIPTORS = new Set(
  "black white red blue green silver grey gray gold chrome gloss glossy matte smoke carbon fiber fibre led rgb front rear back side left right interior exterior x r one two big small cover kit light".split(" ").map(stem)
);

/** Products whose name is a pair of words; matching only one of them is a wrong result. */
const PAIRS = [
  "seat cover", "car cover", "top cover", "engine cover", "tyre cover", "tire cover", "wheel cover",
  "key cover", "key chain", "mirror cover", "floor mat", "body kit", "fog light", "head light",
  "tail light", "back light", "dash cam", "android panel", "android screen", "android lcd",
  "number plate", "license plate", "phone holder", "mobile holder", "cup holder", "parking sensor",
  "sun shade", "air press",
].map((p) => p.split(" ").map(stem));

/**
 * Real words (parts and cars) that must never be "corrected" into something else when the shop
 * does not stock them: "horn" is a horn, "santro" is not a misspelt Santa Fe.
 */
const REAL_WORDS = new Set(
  ("horn camera seat tyre tire battery alarm rim wax polish shampoo tint speaker woofer subwoofer amplifier tracker wiper sunroof android screen jack carpet cushion clutch brake engine filter oil " +
    "hilux revo prado santro passo mira mehran bolan cultus khyber baleno margalla coure cuore hiace probox premio axio fielder raize rocky picanto stonic harrier camry crown land rover audi bmw mercedes peugeot proton saga glory daewoo chevrolet mazda subaru volvo tesla").split(" ").map(stem)
);

function stem(word) {
  const w = String(word || "");
  if (w.length <= 3 || !w.endsWith("s") || /(ss|us|is)$/.test(w)) return w;
  if (w.endsWith("ies")) return `${w.slice(0, -3)}y`;
  if (/(ch|sh|x|ss)es$/.test(w)) return w.slice(0, -2);
  return w.slice(0, -1);
}

/** Lower-case whole words, with compounds split. Not stemmed. */
export function searchWords(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[’'`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .flatMap((w) => (COMPOUNDS[w] ? COMPOUNDS[w].split(" ") : [w]));
}

const stems = (text) => searchWords(text).map(stem);

function isYear(word) {
  return /^\d{4}$/.test(word) && Number(word) >= 1980 && Number(word) <= 2035;
}

const THIS_YEAR_OPEN_END = 2100;

function yearRangesOf(doc) {
  const ranges = [];
  const push = (from, to) => {
    const a = Number(from) || 0;
    if (!a) return;
    ranges.push([a, Number(to) || THIS_YEAR_OPEN_END]);
  };
  for (const c of doc.compatibleCars || []) push(c?.yearFrom, c?.yearTo);
  for (const v of doc.vehicleCompatibility?.vehicles || []) push(v?.yearFrom, v?.yearTo);
  const name = String(doc.name || "");
  for (const m of name.matchAll(/\b((?:19|20)\d{2})\s*[-–—/]\s*((?:19|20)\d{2}|present)\b/gi)) {
    push(m[1], /present/i.test(m[2]) ? null : m[2]);
  }
  return ranges;
}

/** @param {object[]} docs lean products with `categories` populated with names */
export function buildCatalogIndex(docs) {
  const vocabulary = new Map(); // stem -> { count, surface } from names, categories and cars
  const known = new Set(); // every stem seen anywhere, tags and aliases included
  const strong = new Set(); // stems used in product or category names
  const carWords = new Set(); // makes and models

  const learn = (text, isStrong) => {
    for (const surface of searchWords(text)) {
      const s = stem(surface);
      known.add(s);
      if (isStrong) strong.add(s);
      const seen = vocabulary.get(s);
      if (seen) {
        seen.count += 1;
        seen.surfaces.set(surface, (seen.surfaces.get(surface) || 0) + 1);
      } else {
        vocabulary.set(s, { count: 1, surfaces: new Map([[surface, 1]]) });
      }
    }
  };

  const rows = (docs || []).map((doc) => {
    const categoryNames = (doc.categories || []).map((c) => c?.name).filter(Boolean);
    const carText = [
      ...(doc.compatibleCars || []).map((c) => `${c?.make || ""} ${c?.model || ""}`),
      ...(doc.vehicleCompatibility?.vehicles || []).map((v) => `${v?.make || ""} ${v?.model || ""}`),
    ].join(" ");
    learn(doc.name, true);
    categoryNames.forEach((n) => learn(n, true));
    learn(carText, false);
    stems(carText).forEach((s) => carWords.add(s));
    const aliasStems = stems(aliasTextForProductDoc(doc));
    const tagStems = stems(`${(doc.tags || []).join(" ")} ${String(doc.slug || "").replace(/-/g, " ")}`);
    aliasStems.forEach((s) => known.add(s));
    tagStems.forEach((s) => known.add(s));
    const name = stems(doc.name);
    return {
      id: String(doc._id || doc.id),
      name,
      nameSet: new Set(name),
      categories: categoryNames.map(stems),
      categorySet: new Set(categoryNames.flatMap(stems)),
      carSet: new Set(stems(carText)),
      aliasSet: new Set(aliasStems),
      tagSet: new Set(tagStems),
      years: yearRangesOf(doc),
      sku: String(doc.articleNo || "").toLowerCase(),
      featured: Boolean(doc.featured || doc.isFeatured),
      createdAt: new Date(doc.createdAt || 0).getTime() || 0,
    };
  });

  return { rows, vocabulary, known, strong, carWords };
}

/** Damerau–Levenshtein distance, giving up past `max`. */
function editDistance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2 = null;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, prev2[j - 2] + 1);
      }
      row.push(v);
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
    prev2 = prev;
    prev = row;
  }
  return prev[b.length];
}

function hasPrefixInVocabulary(index, word) {
  if (word.length < 3) return false;
  for (const w of index.vocabulary.keys()) if (w.startsWith(word)) return true;
  return false;
}

/** The catalogue word this one is most likely a misspelling of, or null. */
export function correctWord(index, surface) {
  const word = stem(surface);
  if (word.length < 4 || /\d/.test(word)) return null;
  if (index.known.has(word) || REAL_WORDS.has(word) || SYNONYMS[word]) return null;
  if (hasPrefixInVocabulary(index, surface)) return null;
  const max = word.length >= 6 ? 2 : 1;
  let best = null;
  for (const [candidate, info] of index.vocabulary) {
    if (candidate.length < 4 || /\d/.test(candidate)) continue;
    const d = editDistance(word, candidate, max);
    if (d > max) continue;
    // Two slips are believable in "carola" → "corolla", not in "santro" → "santa".
    if (d === 2 && (candidate[0] !== word[0] || 1 - d / Math.max(word.length, candidate.length) < 0.7)) continue;
    if (!best || d < best.d || (d === best.d && info.count > best.count)) {
      best = { d, count: info.count, info };
    }
  }
  if (!best) return null;
  // "spliter" → "splitter", not "splitters": keep the form the shopper was typing.
  return [...best.info.surfaces.entries()].sort(
    (a, b) => editDistance(surface, a[0], 9) - editDistance(surface, b[0], 9) || b[1] - a[1]
  )[0][0];
}

function parseQuery(index, q) {
  const original = searchWords(q);
  const originalStems = original.map(stem);
  const inPair = new Set();
  for (const [a, b] of PAIRS) {
    for (let i = 0; i < originalStems.length - 1; i += 1) {
      if (originalStems[i] === a && originalStems[i + 1] === b) {
        inPair.add(i);
        inPair.add(i + 1);
      }
    }
  }

  let corrected = false;
  const words = original.flatMap((w, i) => {
    if (inPair.has(i) || STOPWORDS.has(w) || isYear(w)) return [w];
    const fix = correctWord(index, w);
    if (!fix) return [w];
    corrected = true;
    return [fix];
  });

  const stemmed = words.map(stem);
  const units = [];
  const years = [];
  const optional = [];
  for (let i = 0; i < words.length; i += 1) {
    const pair = PAIRS.find(([a, b]) => stemmed[i] === a && stemmed[i + 1] === b);
    if (pair) {
      units.push({ pair });
      i += 1;
      continue;
    }
    if (STOPWORDS.has(words[i])) continue;
    if (isYear(words[i])) years.push(Number(words[i]));
    else if (OPTIONAL.has(stemmed[i])) optional.push(stemmed[i]);
    else if (!units.some((u) => u.word === stemmed[i])) units.push({ word: stemmed[i] });
  }
  // "universal", "pair" … typed alone are still a search.
  if (!units.length && optional.length) optional.splice(0).forEach((word) => units.push({ word }));

  return { words, stemmed, units, years, optional, correctedQuery: corrected ? words.join(" ") : "" };
}

function forms(word) {
  return [word, ...(SYNONYMS[word] || [])];
}

/** Both words next to each other (one word may sit between), in order. */
function pairIn(list, [a, b]) {
  const as = forms(a);
  const bs = forms(b);
  for (let i = 0; i < list.length; i += 1) {
    if (!as.includes(list[i])) continue;
    if (bs.includes(list[i + 1]) || bs.includes(list[i + 2])) return true;
  }
  return false;
}

/** 0 = no match. */
function unitScore(index, row, unit) {
  if (unit.pair) {
    if (pairIn(row.name, unit.pair)) return 18;
    if (row.categories.some((c) => pairIn(c, unit.pair))) return 8;
    return 0;
  }
  const { word } = unit;
  if (row.nameSet.has(word)) return 10;
  if (row.carSet.has(word)) return 8;
  const synonyms = SYNONYMS[word] || [];
  if (synonyms.some((s) => row.nameSet.has(s))) return 7;
  if (row.categorySet.has(word)) return 5;
  if (synonyms.some((s) => row.categorySet.has(s))) return 4;
  if (row.aliasSet.has(word)) return 3;
  // A tag only counts when the word never appears in a product or category name: otherwise a
  // splitter tagged "spoiler" would be listed as one.
  if (!index.strong.has(word) && row.tagSet.has(word)) return 3;
  // Still typing ("coro"): only for words the catalogue does not already know in full.
  if (word.length >= 3 && !index.known.has(word) && !synonyms.length) {
    if (row.name.some((n) => n.startsWith(word))) return 6;
    for (const c of row.carSet) if (c.startsWith(word)) return 5;
    for (const c of row.categorySet) if (c.startsWith(word)) return 3;
  }
  return 0;
}

function fitsYear(row, years) {
  return row.years.some(([from, to]) => years.some((y) => y >= from && y <= to));
}

/**
 * @param {ReturnType<typeof buildCatalogIndex>} index
 * @param {string} q
 * @param {{ allowed?: Set<string> }} [opts] ids that pass the page's other filters
 * @returns {{ ids: string[], match: "all"|"exact"|"related"|"none", correctedQuery: string }}
 */
export function searchCatalogIndex(index, q, { allowed } = {}) {
  const parsed = parseQuery(index, q);
  const { units, years, optional, correctedQuery } = parsed;
  const rows = allowed ? index.rows.filter((r) => allowed.has(r.id)) : index.rows;
  const byNewest = (a, b) => Number(b.row.featured) - Number(a.row.featured) || b.row.createdAt - a.row.createdAt;
  const done = (list, match) => ({ ids: list.map((x) => x.row.id), match, correctedQuery: match === "none" ? "" : correctedQuery });

  const sku = String(q || "").trim().toLowerCase();
  if (sku.length >= 5 && /[a-z]/.test(sku) && /[-_\d]/.test(sku) && !/\s/.test(sku)) {
    const hits = rows.filter((r) => r.sku && r.sku.startsWith(sku));
    if (hits.length) return { ids: hits.map((r) => r.id), match: "exact", correctedQuery: "" };
  }

  if (!units.length) {
    if (!parsed.words.length) return done([], "none");
    const pool = years.length ? rows.filter((r) => fitsYear(r, years)) : rows;
    return done(pool.map((row) => ({ row })).sort(byNewest), years.length ? "exact" : "all");
  }

  const phrase = parsed.stemmed.filter((w) => !STOPWORDS.has(w)).join(" ");
  const scored = rows.map((row) => {
    const scores = units.map((u) => unitScore(index, row, u));
    let score = scores.reduce((a, b) => a + b, 0);
    if (scores.every((s) => s >= 10)) score += 8;
    const name = row.name.join(" ");
    if (` ${name} `.includes(` ${phrase} `)) score += 12;
    if (name.startsWith(phrase)) score += 4;
    score += optional.filter((w) => row.nameSet.has(w)).length * 2;
    score -= row.name.length * 0.15;
    return { row, scores, score, yearOk: !years.length || fitsYear(row, years) };
  });
  const byScore = (a, b) => b.score - a.score || byNewest(a, b);

  const full = scored.filter((x) => x.scores.every(Boolean));
  const fullInYear = full.filter((x) => x.yearOk);
  if (fullInYear.length) return done(fullInYear.sort(byScore), "exact");
  if (full.length) return done(full.sort(byScore), "related");

  // Closest parts. A match on "black" or "LED" alone is not "close", so it must hit a real word.
  const meaningful = units.map((u) => Boolean(u.pair) || !DESCRIPTORS.has(u.word));
  let most = 0;
  const partial = scored.filter((x) => x.scores.some((s, i) => s && meaningful[i]));
  for (const x of partial) most = Math.max(most, x.scores.filter(Boolean).length);
  if (!most) return done([], "none");
  let closest = partial.filter((x) => x.scores.filter(Boolean).length === most);
  // "civic perfume": no perfume is made for a Civic, so show the perfumes, not every Civic part.
  const isPart = units.map((u, i) => meaningful[i] && (Boolean(u.pair) || !index.carWords.has(u.word)));
  const withPart = closest.filter((x) => x.scores.some((s, i) => s && isPart[i]));
  if (withPart.length) closest = withPart;
  const closestInYear = closest.filter((x) => x.yearOk);
  return done((closestInYear.length ? closestInYear : closest).sort(byScore), "related");
}
