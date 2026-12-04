/**
 * Lightweight Pakistan geography for the dashboard orders map — no map tiles, no API keys.
 * Coordinates are approximate city centres (good enough for bubbles on a country map).
 * The outline is a simplified, approximate border for orientation only (not a survey map).
 */

/** [lat, lng] by normalised city key (lowercase letters only). */
const CITY_COORDS = {
  karachi: [24.86, 67.01], lahore: [31.55, 74.34], islamabad: [33.69, 73.05], rawalpindi: [33.6, 73.04],
  faisalabad: [31.42, 73.08], multan: [30.2, 71.47], hyderabad: [25.4, 68.37], gujranwala: [32.16, 74.19],
  peshawar: [34.01, 71.58], quetta: [30.18, 66.97], sialkot: [32.49, 74.53], sargodha: [32.08, 72.67],
  bahawalpur: [29.4, 71.68], sukkur: [27.71, 68.85], larkana: [27.56, 68.21], sheikhupura: [31.71, 73.98],
  jhang: [31.27, 72.32], rahimyarkhan: [28.42, 70.3], gujrat: [32.57, 74.08], mardan: [34.2, 72.04],
  kasur: [31.12, 74.45], deraghazikhan: [30.05, 70.63], sahiwal: [30.66, 73.11], nawabshah: [26.24, 68.41],
  okara: [30.81, 73.45], mingora: [34.77, 72.36], swat: [34.77, 72.36], chiniot: [31.72, 72.98],
  kamoke: [31.97, 74.22], mandibahauddin: [32.58, 73.49], jhelum: [32.93, 73.73], sadiqabad: [28.31, 70.13],
  jacobabad: [28.28, 68.44], shikarpur: [27.96, 68.64], khanewal: [30.3, 71.93], hafizabad: [32.07, 73.69],
  kohat: [33.58, 71.44], muzaffargarh: [30.07, 71.19], khanpur: [28.65, 70.66], gojra: [31.15, 72.69],
  bahawalnagar: [29.99, 73.25], abbottabad: [34.15, 73.21], muridke: [31.8, 74.26], pakpattan: [30.34, 73.39],
  chishtian: [29.8, 72.86], daska: [32.32, 74.35], mansehra: [34.33, 73.2], attock: [33.77, 72.36],
  vehari: [30.04, 72.35], wahcantt: [33.8, 72.7], wah: [33.8, 72.7], taxila: [33.75, 72.79],
  deraismailkhan: [31.83, 70.9], mirpurkhas: [25.53, 69.01], nowshera: [34.02, 71.98], charsadda: [34.15, 71.74],
  swabi: [34.12, 72.47], kamalia: [30.73, 72.65], narowal: [32.1, 74.87], layyah: [30.96, 70.94],
  bhakkar: [31.63, 71.07], mianwali: [32.58, 71.54], tobateksingh: [30.97, 72.48], khushab: [32.3, 72.35],
  chakwal: [32.93, 72.86], kotli: [33.52, 73.9], muzaffarabad: [34.37, 73.47], mirpur: [33.15, 73.75],
  gilgit: [35.92, 74.31], skardu: [35.3, 75.63], hunza: [36.32, 74.65], gwadar: [25.12, 62.33],
  turbat: [26.0, 63.04], khuzdar: [27.8, 66.62], chaman: [30.92, 66.45], zhob: [31.34, 69.45],
  sibi: [29.54, 67.88], thatta: [24.75, 67.92], badin: [24.66, 68.84], tandoadam: [25.76, 68.66],
  tandoallahyar: [25.46, 68.72], dadu: [26.73, 67.78], khairpur: [27.53, 68.76], ghotki: [28.01, 69.32],
  umerkot: [25.36, 69.74], sanghar: [26.05, 68.95], haripur: [33.99, 72.93], bannu: [32.99, 70.6],
  lakkimarwat: [32.61, 70.91], chitral: [35.85, 71.79], timergara: [34.83, 71.84], batkhela: [34.62, 71.97],
  murree: [33.91, 73.39], gujarkhan: [33.25, 73.3], kharian: [32.81, 73.86], lalamusa: [32.7, 73.96],
  wazirabad: [32.44, 74.12], pasrur: [32.26, 74.66], shakargarh: [32.26, 75.16], burewala: [30.17, 72.65],
  arifwala: [30.29, 73.07], depalpur: [30.67, 73.65], pattoki: [31.02, 73.85], raiwind: [31.25, 74.21],
  nankanasahib: [31.45, 73.71], jaranwala: [31.33, 73.42], samundri: [31.06, 72.95], kotaddu: [30.47, 70.97],
  rajanpur: [29.1, 70.33], jampur: [29.64, 70.6], lodhran: [29.53, 71.63], hasilpur: [29.69, 72.55],
  ahmedpureast: [29.14, 71.26], ahmadpureast: [29.14, 71.26], liaquatpur: [28.93, 70.95], hub: [25.05, 66.89],
  loralai: [30.37, 68.6], mastung: [29.8, 66.85], kalat: [29.03, 66.59], nushki: [29.55, 66.02],
  deramuradjamali: [28.55, 68.22], kandhkot: [28.24, 69.18], kashmore: [28.43, 69.58], hasanabdal: [33.82, 72.69],
  fatehjang: [33.57, 72.64], talagang: [32.93, 72.42], pindigheb: [33.24, 72.27], sambrial: [32.48, 74.35],
  ugoki: [32.42, 74.46], sohawa: [33.11, 73.42], dina: [33.03, 73.6], phalia: [32.43, 73.58],
  jalalpurjattan: [32.64, 74.21], kunjah: [32.53, 73.97], sarailamgir: [32.9, 73.76], noshera: [34.02, 71.98],
  tankcity: [32.22, 70.38], tank: [32.22, 70.38], katlang: [34.36, 72.08], parachinar: [33.9, 70.1],
  mirpurmathelo: [28.02, 69.55], moro: [26.66, 68.0], mehar: [27.18, 67.82], kotri: [25.37, 68.31],
  jamshoro: [25.43, 68.28], matiari: [25.6, 68.45], hala: [25.81, 68.42], shahdadpur: [25.93, 68.62],
  kambar: [27.59, 68.0], ratodero: [27.8, 68.29], daharki: [28.05, 69.7], tharparkar: [24.75, 70.2],
  mithi: [24.74, 69.8], panjgur: [26.97, 64.09], pishin: [30.58, 67.0], dalbandin: [28.89, 64.41],
};

/** Common spellings → canonical key. */
const ALIASES = {
  sheikhpura: "sheikhupura", shaikhupura: "sheikhupura", dgkhan: "deraghazikhan", deraghazi: "deraghazikhan",
  dikhan: "deraismailkhan", deraismail: "deraismailkhan", ryk: "rahimyarkhan", rahimyar: "rahimyarkhan",
  rawalpindicantt: "rawalpindi", pindi: "rawalpindi", isb: "islamabad", lhr: "lahore", khi: "karachi",
  fsd: "faisalabad", lyallpur: "faisalabad", mbdin: "mandibahauddin", mandibahaudin: "mandibahauddin",
  ttsingh: "tobateksingh", tobatek: "tobateksingh", mirpurazadkashmir: "mirpur", mirpurajk: "mirpur",
  nawab: "nawabshah", shaheedbenazirabad: "nawabshah", benazirabad: "nawabshah", mingorah: "mingora",
  saidusharif: "mingora", tandoallahyaar: "tandoallahyar", kotadu: "kotaddu", ahmedpur: "ahmedpureast",
  hafizbad: "hafizabad", jehlum: "jhelum", gujrawala: "gujranwala", gujranwalacantt: "gujranwala",
  sialkotcantt: "sialkot", lahorecantt: "lahore", karachicity: "karachi", quettacity: "quetta",
  peshawarcantt: "peshawar", wahcant: "wahcantt", kamokee: "kamoke", lalamousa: "lalamusa",
};

export function cityKey(raw) {
  const k = String(raw || "")
    .toLowerCase()
    .replace(/[^a-z]/g, "");
  return ALIASES[k] || k;
}

/** [lat, lng] or null. */
export function cityCoords(raw) {
  const k = cityKey(raw);
  if (!k) return null;
  if (CITY_COORDS[k]) return CITY_COORDS[k];
  // "Lahore Cantt", "Karachi East", "Gujranwala City" → first known city word prefix.
  for (const name of Object.keys(CITY_COORDS)) {
    if (name.length >= 4 && k.startsWith(name)) return CITY_COORDS[name];
  }
  return null;
}

/** Approximate country outline as [lng, lat] (clockwise from the Iran coast). */
export const PK_OUTLINE = [
  [61.6, 25.2], [62.33, 25.12], [63.47, 25.26], [64.6, 25.2], [66.6, 25.4], [66.98, 24.85], [67.5, 24.0],
  [68.2, 23.7], [68.75, 23.95], [70.0, 24.25], [71.1, 24.4], [70.6, 25.7], [70.3, 26.5], [69.6, 27.2],
  [70.4, 28.0], [71.9, 27.9], [72.9, 29.0], [73.4, 29.9], [74.0, 30.3], [74.6, 31.1], [74.5, 31.9],
  [75.0, 32.5], [74.6, 32.9], [74.0, 33.3], [73.9, 34.0], [74.4, 34.7], [75.4, 34.6], [76.8, 35.6],
  [77.8, 35.5], [77.0, 35.9], [75.9, 36.7], [75.4, 36.95], [74.6, 37.03], [73.7, 36.9], [72.5, 36.75],
  [71.6, 36.5], [71.2, 36.0], [71.6, 35.4], [71.0, 34.6], [70.0, 34.0], [69.9, 33.3], [69.5, 33.0],
  [69.3, 31.9], [68.6, 31.7], [67.7, 31.5], [66.7, 31.2], [66.4, 30.0], [66.2, 29.8], [64.0, 29.4],
  [62.5, 29.4], [60.9, 29.8], [61.8, 28.6], [62.8, 28.0], [62.8, 27.2], [63.3, 26.7], [61.9, 26.3],
];

/** Map projection used by the dashboard SVG (viewBox 0 0 W H). */
export const MAP_BOUNDS = { minLng: 60.4, maxLng: 78.2, minLat: 23.3, maxLat: 37.4 };
export function projectToMap(lat, lng, W, H) {
  const { minLng, maxLng, minLat, maxLat } = MAP_BOUNDS;
  return [((lng - minLng) / (maxLng - minLng)) * W, ((maxLat - lat) / (maxLat - minLat)) * H];
}
