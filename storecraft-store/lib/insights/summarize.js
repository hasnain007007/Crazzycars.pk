/**
 * Aggregated, anonymised order figures for /insights/car-accessories-pakistan-2026.
 * Input rows carry only date, city, payment method, total and product keys — no names,
 * phones or addresses ever reach this file. Cities with fewer than MIN_CITY_ORDERS are
 * folded into "Other cities" so no single buyer can be picked out.
 */
export const MIN_CITY_ORDERS = 5;

const PROVINCE_OF = {
  karachi: "Sindh", hyderabad: "Sindh", sukkur: "Sindh", larkana: "Sindh", nawabshah: "Sindh", mirpurkhas: "Sindh",
  lahore: "Punjab", gujranwala: "Punjab", faisalabad: "Punjab", rawalpindi: "Punjab", multan: "Punjab", sialkot: "Punjab",
  sargodha: "Punjab", bahawalpur: "Punjab", gujrat: "Punjab", sahiwal: "Punjab", "rahim yar khan": "Punjab", sheikhupura: "Punjab",
  jhelum: "Punjab", okara: "Punjab", kasur: "Punjab", wazirabad: "Punjab", "dera ghazi khan": "Punjab", chiniot: "Punjab",
  "mandi bahauddin": "Punjab", hafizabad: "Punjab", attock: "Punjab", chakwal: "Punjab", khanewal: "Punjab", vehari: "Punjab",
  "toba tek singh": "Punjab", jhang: "Punjab", narowal: "Punjab", daska: "Punjab", kamoke: "Punjab", "wah cantt": "Punjab",
  taxila: "Punjab", mianwali: "Punjab", "pak pattan": "Punjab", pakpattan: "Punjab", bahawalnagar: "Punjab", muridke: "Punjab",
  islamabad: "Islamabad Capital Territory",
  peshawar: "Khyber Pakhtunkhwa", mardan: "Khyber Pakhtunkhwa", abbottabad: "Khyber Pakhtunkhwa", swat: "Khyber Pakhtunkhwa",
  mingora: "Khyber Pakhtunkhwa", kohat: "Khyber Pakhtunkhwa", "dera ismail khan": "Khyber Pakhtunkhwa", mansehra: "Khyber Pakhtunkhwa",
  nowshera: "Khyber Pakhtunkhwa", charsadda: "Khyber Pakhtunkhwa", swabi: "Khyber Pakhtunkhwa", haripur: "Khyber Pakhtunkhwa", bannu: "Khyber Pakhtunkhwa",
  quetta: "Balochistan", gwadar: "Balochistan", turbat: "Balochistan", khuzdar: "Balochistan",
  muzaffarabad: "Azad Kashmir", mirpur: "Azad Kashmir", kotli: "Azad Kashmir", bhimber: "Azad Kashmir",
  gilgit: "Gilgit-Baltistan", skardu: "Gilgit-Baltistan",
};

export function cleanCity(raw) {
  const s = String(raw || "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .replace(/\b(city|cantt?|district|pakistan)\b$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!s) return "";
  if (s === "isb" || s.startsWith("islamabad")) return "islamabad";
  if (s === "rwp" || s.startsWith("rawalpindi") || s === "pindi") return "rawalpindi";
  if (s === "khi" || s.startsWith("karachi")) return "karachi";
  if (s === "lhr" || s.startsWith("lahore")) return "lahore";
  if (s.startsWith("gujranwala")) return "gujranwala";
  if (s.startsWith("faisalabad") || s === "fsd") return "faisalabad";
  return s;
}

export const provinceOf = (city) => PROVINCE_OF[cleanCity(city)] || "";
const title = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase());

function share(count, total) {
  return total ? Math.round((count / total) * 1000) / 10 : 0;
}

function ranked(map, total, limit) {
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])))
    .slice(0, limit)
    .map(([label, count]) => ({ label, count, share: share(count, total) }));
}

/** "Rs 3,000–3,999" band around the median order value (bands of Rs 1,000). */
export function valueBand(values) {
  const v = values.filter((x) => x > 0).sort((a, b) => a - b);
  if (!v.length) return null;
  const median = v[Math.floor(v.length / 2)];
  const lo = Math.floor(median / 1000) * 1000;
  return { lo, hi: lo + 999, median };
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function karachiParts(date) {
  // Pakistan has no daylight saving: UTC+5 all year.
  const d = new Date(new Date(date).getTime() + 5 * 3_600_000);
  return { day: d.getUTCDay(), hour: d.getUTCHours() };
}

/**
 * @param {Array<{createdAt, city, paymentMethod, total, productKeys: string[]}>} orders
 * @param {Map<string, {car?: string, type?: string}>} productInfo
 */
export function summarizeInsights(orders, productInfo, period) {
  const n = orders.length;
  const cars = new Map();
  const types = new Map();
  const provinces = new Map();
  const cities = new Map();
  const days = new Map();
  const hours = new Map();
  let cod = 0;
  let carOrders = 0;
  let typeOrders = 0;
  let provinceKnown = 0;
  const totals = [];

  for (const o of orders) {
    const orderCars = new Set();
    const orderTypes = new Set();
    for (const key of o.productKeys || []) {
      const info = productInfo.get(String(key));
      if (info?.car) orderCars.add(info.car);
      if (info?.type) orderTypes.add(info.type);
    }
    if (orderCars.size) carOrders += 1;
    if (orderTypes.size) typeOrders += 1;
    for (const c of orderCars) cars.set(c, (cars.get(c) || 0) + 1);
    for (const t of orderTypes) types.set(t, (types.get(t) || 0) + 1);

    const city = cleanCity(o.city);
    const prov = provinceOf(city);
    if (prov) {
      provinceKnown += 1;
      provinces.set(prov, (provinces.get(prov) || 0) + 1);
    }
    if (city) cities.set(city, (cities.get(city) || 0) + 1);

    if (String(o.paymentMethod || "").toLowerCase() === "cod") cod += 1;
    totals.push(Number(o.total) || 0);
    const { day, hour } = karachiParts(o.createdAt);
    days.set(DAYS[day], (days.get(DAYS[day]) || 0) + 1);
    const slot = `${String(hour).padStart(2, "0")}:00–${String(hour).padStart(2, "0")}:59`;
    hours.set(slot, (hours.get(slot) || 0) + 1);
  }

  const cityRows = [];
  let otherCities = 0;
  for (const [c, count] of [...cities.entries()].sort((a, b) => b[1] - a[1])) {
    if (count >= MIN_CITY_ORDERS && cityRows.length < 10) cityRows.push({ label: title(c), count, share: share(count, n) });
    else otherCities += count;
  }

  return {
    period,
    sampleSize: n,
    topCars: { sample: carOrders, rows: ranked(cars, carOrders, 10) },
    topTypes: { sample: typeOrders, rows: ranked(types, typeOrders, 10) },
    provinces: { sample: provinceKnown, rows: ranked(provinces, provinceKnown, 10) },
    topCities: { sample: n, rows: cityRows, other: otherCities },
    orderValue: { sample: totals.filter((x) => x > 0).length, band: valueBand(totals) },
    cod: { sample: n, count: cod, share: share(cod, n) },
    busiestDays: { sample: n, rows: ranked(days, n, 7) },
    busiestHours: { sample: n, rows: ranked(hours, n, 5) },
  };
}
