/**
 * Run Courier airbill PDF — PostEx-style layout, exactly 3 equal labels per A4.
 * Portal has no PDF API — we build from invoice HTML + order number from our DB.
 *
 * Branding is always CrazzyCars.pk — never reuse another merchant's logo/name from
 * the courier portal HTML (e.g. a previous shipper account still on the invoice).
 */

import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";
import { prepareRunCourierInvoiceHtml } from "./runcourierInvoice.js";
import {
  DEFAULT_POSTEX_REMARKS,
  resolveOrderPhone,
  resolvePostexCodAmount,
} from "./postex.js";

const A4_W = 595.28;
const A4_H = 841.89;

/** Shipper identity printed on every airbill (never portal merchant branding). */
const CRAZZYCARS_SHIPPER = {
  company: "CrazzyCars.pk",
  // Official WhatsApp / order line (owner 13 Dec 2026) — not the old 0330 shop line.
  phone: "03284010007",
  phoneDisplay: "+92 328 4010007",
  // City-only pickup on labels (no street / housing block).
  pickup: "Gujranwala, Punjab, Pakistan",
  originCity: "Gujranwala",
  /** Live storefront logo — avoids bundling public/ via fs in the serverless trace. */
  logoUrl: "https://crazzycars.pk/logo.png",
};

/** Strip other-merchant marks that sometimes leak from courier invoice HTML. */
const FOREIGN_BRAND_RE =
  /\b(vitality|zelvo|medico\s*pakistan|vit[-\s]?\d+)\b/gi;

/**
 * Pretty last-mile carrier name (Leopard / TCS / Trax…) — never "Run Courier".
 * Run Courier is only the booking portal; riders need the actual Select API carrier.
 */
function prettyCarrierName(name) {
  const s = String(name || "").trim();
  if (!s) return "";
  const lower = s.toLowerCase().replace(/\s+/g, "");
  if (lower.includes("postex")) return "PostEx";
  if (lower.includes("leopard")) return "Leopards";
  if (lower.includes("trax")) return "Trax";
  if (lower === "tcs" || lower.startsWith("tcs")) return "TCS";
  if (lower.includes("m&p") || lower.includes("mnp") || lower === "mp") return "M&P";
  if (lower.includes("daewoo")) return "Daewoo";
  if (lower.includes("dastaq")) return "Dastaq";
  if (lower.includes("ahl")) return "AHL";
  if (lower.includes("bluex")) return "BlueEx";
  // Booking portal only — not a last-mile name.
  // "RC" is what Run Courier returns for RC-leopard bookings (GW… CNs).
  if (
    lower.includes("runcourier") ||
    lower.includes("run-courier") ||
    lower === "run" ||
    lower === "rc" ||
    lower === "auto"
  ) {
    return "";
  }
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Short courier label for the airbill (not a second logo — just who carries the parcel).
 * Prefer Select API (Leopard2 / TCS / Trax) over the Run Courier portal name.
 *
 * IMPORTANT: Trax / Digi CNs are also long numeric — never treat digits alone as PostEx
 * when runCourierApi / last-mile carrier is already known (that printed "Via PostEx" on Trax).
 * @param {string} raw
 * @param {{ tracking?: string, runCourierApi?: string }} [hints]
 */
export function normalizeCourierLabel(raw, hints = {}) {
  const api = String(hints.runCourierApi || "").trim();
  const tracking = String(hints.tracking || "").trim().toUpperCase();
  const rawStr = String(raw || "").trim();

  // Explicit PostEx on the order / opts beats a leftover Leopard2 Select API.
  const fromRawEarly = prettyCarrierName(rawStr);
  if (fromRawEarly === "PostEx") return "PostEx";

  // Select API / last-mile from booking (Leopard2, TCS, Trax, M&P, …) wins over CN shape.
  // Trax CNs look numeric like PostEx — trusting digits first wrongly printed "Via PostEx".
  const fromApi = prettyCarrierName(api);
  if (fromApi && fromApi !== "PostEx") return fromApi;
  if (fromRawEarly && fromRawEarly !== "PostEx") return fromRawEarly;

  // "Run Courier (Leopard2)" → Leopards
  const paren = rawStr.match(/run\s*courier\s*\(([^)]+)\)/i);
  if (paren) {
    const fromParen = prettyCarrierName(paren[1]);
    if (fromParen) return fromParen;
  }

  // Tracking shape only when we have no last-mile signal.
  if (/^DA\d+/i.test(tracking)) return "Leopards";
  if (/^GW\d+/i.test(tracking)) return "Leopards";
  // Digits alone → PostEx only with zero RC context (no Trax/TCS Select API).
  if (/^\d{10,}$/.test(tracking) && !fromApi && !fromRawEarly) return "PostEx";

  if (fromApi) return fromApi;
  if (fromRawEarly) return fromRawEarly;

  return "Courier";
}
/** PostEx-style: exactly 3 equal airbills fill one A4 (no empty page footer). */
const LABELS_PER_PAGE = 3;
const PAGE_MARGIN = 10;
const SIDE_MARGIN = 12;
const LABEL_GAP = 6;
const LABEL_H = Math.floor(
  (A4_H - PAGE_MARGIN * 2 - LABEL_GAP * (LABELS_PER_PAGE - 1)) / LABELS_PER_PAGE
); // ~269pt

/** Destination city → short code (PostEx airbill style). */
const CITY_CODES = {
  gujranwala: "GRW",
  lahore: "LHE",
  karachi: "KHI",
  islamabad: "ISB",
  rawalpindi: "RWP",
  quetta: "UET",
  peshawar: "PEW",
  faisalabad: "LYP",
  multan: "MUX",
  sialkot: "SKT",
  hyderabad: "HDD",
  sukkur: "SKZ",
  sahiwal: "SWL",
  khairpur: "KHP",
  hafizabad: "HFD",
  tulamba: "TLB",
  gujrat: "GJT",
  bahawalpur: "BHV",
  sargodha: "SGI",
  abbottabad: "AAW",
};

function stripToLines(html) {
  let clean = String(html || "");
  clean = clean.replace(/<style[\s\S]*?<\/style>/gi, "");
  clean = clean.replace(/<script[\s\S]*?<\/script>/gi, "");
  clean = clean.replace(/<(br|tr|li|p|h\d|div|td|th)[^>]*>/gi, "\n");
  clean = clean.replace(/<[^>]+>/g, " ");
  clean = clean.replace(/[ \t]+/g, " ");
  return clean
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && l !== "-->" && l !== "<!--");
}

function valueAfter(lines, label, { offset = 1 } = {}) {
  const needle = String(label).toLowerCase().replace(/:$/, "");
  for (let i = 0; i < lines.length; i += 1) {
    const l = lines[i].toLowerCase().replace(/:$/, "");
    if (l === needle || l.startsWith(`${needle}:`) || l.startsWith(`${needle} `)) {
      const same = lines[i].split(":").slice(1).join(":").trim();
      if (same) return same;
      for (let j = i + offset; j < Math.min(i + offset + 3, lines.length); j += 1) {
        const v = lines[j];
        if (!v) continue;
        if (
          /^(shipper|consignee|company|name|phone|address|date|services|origin|destination|weight|booking|reference|order|cod|no\.|product|special|kindly|run courier)/i.test(
            v
          )
        ) {
          continue;
        }
        return v;
      }
    }
  }
  return "";
}

function firstMatch(lines, re) {
  for (const l of lines) {
    const m = l.match(re);
    if (m) return (m[1] || m[0] || "").trim();
  }
  return "";
}

function parseAirbillFields(html) {
  const lines = stripToLines(html);
  const tracking =
    firstMatch(lines, /\b(GW\d{6,}|\d{10,})\b/) ||
    firstMatch(lines, /^No\.\s*#?\s*(.+)$/i);

  let date = "";
  let services = "Overnight";
  let origin = "";
  let weight = "";
  let bookingType = "Invoice";
  let destination = "";

  const dateIdx = lines.findIndex((l) => /^date$/i.test(l));
  if (
    dateIdx >= 0 &&
    /^services$/i.test(lines[dateIdx + 1] || "") &&
    /^origin$/i.test(lines[dateIdx + 2] || "")
  ) {
    date = lines[dateIdx + 3] || "";
    services = lines[dateIdx + 4] || services;
    origin = lines[dateIdx + 5] || "";
  } else {
    date = firstMatch(lines, /(\d{2}\/\d{2}\/\d{4})/);
  }

  const weightIdx = lines.findIndex((l) => /^weight\s*:?$/i.test(l));
  if (
    weightIdx >= 0 &&
    /booking/i.test(lines[weightIdx + 1] || "") &&
    /destination/i.test(lines[weightIdx + 2] || "")
  ) {
    weight = lines[weightIdx + 3] || "";
    bookingType = lines[weightIdx + 4] || bookingType;
    destination = lines[weightIdx + 5] || "";
  } else {
    weight = firstMatch(lines, /([\d.]+)\s*Kg/i);
    destination = valueAfter(lines, "Destination");
  }

  // Always CrazzyCars — ignore portal company/pickup (may still show a prior merchant).
  const company = CRAZZYCARS_SHIPPER.company;
  const shipperPhone = CRAZZYCARS_SHIPPER.phoneDisplay;
  const pickup = CRAZZYCARS_SHIPPER.pickup;
  let consigneeName = "";
  let consigneePhone = "";
  let consigneeAddress = "";

  const shipperIdx = lines.findIndex((l) => /^shipper$/i.test(l));
  if (shipperIdx >= 0) {
    const block = lines.slice(shipperIdx, shipperIdx + 45);

    // Portal HTML is a 2-col Shipper|Consignee table: first Name is consignee.
    // A later dedicated Consignee block also has Name — prefer the last Name label.
    const nameIndexes = block
      .map((l, i) => (/^name:?$/i.test(l) ? i : -1))
      .filter((i) => i >= 0);
    if (nameIndexes.length) {
      const nameIdx = nameIndexes[nameIndexes.length - 1];
      consigneeName = block[nameIdx + 1] || "";
    }

    const phoneIndexes = block
      .map((l, i) => (/^phone\s*no\s*:?$/i.test(l) ? i : -1))
      .filter((i) => i >= 0);
    if (phoneIndexes.length > 1) {
      consigneePhone = block[phoneIndexes[phoneIndexes.length - 1] + 1] || "";
    } else if (phoneIndexes[0] != null) {
      // Only one phone in the block — treat as consignee when shipper is forced.
      consigneePhone = block[phoneIndexes[0] + 1] || "";
    }

    const addressIndexes = block
      .map((l, i) => (/^address:?$/i.test(l) ? i : -1))
      .filter((i) => i >= 0);
    if (addressIndexes.length) {
      // Last Address: in the block is the consignee delivery address.
      const consigneeAddrIdx = addressIndexes[addressIndexes.length - 1];
      consigneeAddress = block[consigneeAddrIdx + 1] || "";
    }
  }

  if (!consigneeName) consigneeName = valueAfter(lines, "Name");
  // Never show the store/company as the consignee name.
  if (consigneeName && /^crazzycars/i.test(consigneeName)) consigneeName = "";
  if (consigneeName && FOREIGN_BRAND_RE.test(consigneeName)) consigneeName = "";
  FOREIGN_BRAND_RE.lastIndex = 0;
  const phones = lines.filter((l) => /^03\d{9}$/.test(l.replace(/\s/g, "")));
  if (!consigneePhone) consigneePhone = phones[0] || "";
  if (!consigneeAddress) consigneeAddress = valueAfter(lines, "Address");

  let cod = "";
  const codIdx = lines.findIndex((l) => /^cod amount$/i.test(l));
  if (codIdx >= 0) {
    for (let j = codIdx + 1; j < Math.min(codIdx + 6, lines.length); j += 1) {
      const v = lines[j];
      if (/[\d,]+\.?\d*/.test(v) && !/^rs:?$/i.test(v)) {
        cod = v.replace(/^rs:?\s*/i, "").trim();
        break;
      }
    }
  }
  if (!cod) cod = firstMatch(lines, /([\d,]+\.\d{2})/) || "";

  let orderId = "";
  const orderIdx = lines.findIndex((l) => /^order id\.?\s*:?$/i.test(l));
  if (orderIdx >= 0) {
    const next = lines[orderIdx + 1] || "";
    if (next && !/^rs:?$/i.test(next) && !/^cod/i.test(next) && !/^reference/i.test(next)) {
      orderId = next;
    }
  }

  let reference =
    valueAfter(lines, "Reference No. #") || valueAfter(lines, "Reference No.") || "";
  if (reference === "0") reference = "";

  const product =
    valueAfter(lines, "Product Description") ||
    firstMatch(lines, /Product Description\s*:\s*(.+)/i) ||
    "";

  return {
    tracking: tracking || "",
    date,
    services,
    // Pickup city is always CrazzyCars Gujranwala — ignore portal origin (other merchants).
    origin: CRAZZYCARS_SHIPPER.originCity,
    destination,
    weight,
    bookingType,
    company,
    shipperPhone,
    pickup,
    consigneeName,
    consigneePhone,
    consigneeAddress,
    reference,
    orderId,
    cod,
    pieces: valueAfter(lines, "No. of Pieces") || "1",
    product: scrubForeignBrand(product) || "Car accessories",
    instructions: scrubForeignBrand(valueAfter(lines, "Special Instruction") || ""),
    // Leave courier empty — caller fills via normalizeCourierLabel(runCourierApi).
    // Never hardcode Leopard2 (that printed "Via Leopard" on PostEx rebooks).
    courier: "",
  };
}

function scrubForeignBrand(text) {
  return String(text || "")
    .replace(FOREIGN_BRAND_RE, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+,/g, ",")
    .trim();
}

function extractDataImages(html) {
  const out = { trackingBarcode: null, orderBarcode: null, logo: null, qr: null };
  const re = /<img\b[^>]*src=(["'])(data:image\/[a-zA-Z0-9+.-]+;base64,[A-Za-z0-9+/=\s]+)\1[^>]*>/gi;
  const imgs = [];
  let m;
  while ((m = re.exec(html))) {
    imgs.push({ dataUri: m[2].replace(/\s+/g, "") });
  }
  const pngs = imgs.filter((i) => i.dataUri.startsWith("data:image/png"));
  // Portal only embeds tracking barcode (+ QR). Never use portal JPG logos —
  // those are often another merchant's mark still sitting on the invoice HTML.
  out.trackingBarcode = pngs[0]?.dataUri || null;
  out.logo = null;
  out.qr = pngs.length > 1 ? pngs[pngs.length - 1].dataUri : pngs[1]?.dataUri || null;
  return out;
}

/** Load CrazzyCars.pk logo bytes from the live storefront. */
async function loadCrazzyCarsLogoBytes() {
  try {
    const res = await fetch(CRAZZYCARS_SHIPPER.logoUrl, {
      method: "GET",
      headers: { Accept: "image/*", "User-Agent": "CrazzycarsLabel/1.0" },
      cache: "force-cache",
    });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length ? buf : null;
  } catch {
    return null;
  }
}

async function fetchPortalBarcodeDataUri(code) {
  const value = String(code || "").trim();
  if (!value || value === "-" || value === "0") return null;
  const url = `https://portal.runcourier.com/barcode.php?code=${encodeURIComponent(value)}`;
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: { Accept: "image/*,*/*", "User-Agent": "CrazzycarsLabel/1.0" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (!buf.length) return null;
    const ct = String(res.headers.get("content-type") || "image/png").split(";")[0].trim();
    if (!ct.startsWith("image/")) return null;
    return `data:${ct};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

function dataUriToBytes(dataUri) {
  const s = String(dataUri || "");
  const i = s.indexOf("base64,");
  if (i < 0) return null;
  return Buffer.from(s.slice(i + 7), "base64");
}

/** Helvetica/WinAnsi-safe text; keep common Latin punctuation. */
function pdfSafe(text) {
  return String(text || "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u00A0/g, " ")
    .replace(/[^\x20-\x7E\n]/g, "")
    .trim();
}

function drawText(page, text, x, y, opts = {}) {
  const {
    size = 8,
    font,
    color = rgb(0.05, 0.05, 0.05),
    maxWidth = 0,
    lineHeight = 9,
    maxLines = 99,
  } = opts;
  const value = pdfSafe(text);
  if (!value || !font) return y;
  if (!maxWidth) {
    page.drawText(value, { x, y, size, font, color });
    return y;
  }
  const words = value.split(/\s+/);
  let line = "";
  let cy = y;
  let linesUsed = 0;
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    const width = font.widthOfTextAtSize(next, size);
    if (width > maxWidth && line) {
      page.drawText(line, { x, y: cy, size, font, color });
      cy -= lineHeight;
      linesUsed += 1;
      line = w;
      if (linesUsed >= maxLines) return cy;
    } else {
      line = next;
    }
  }
  if (line && linesUsed < maxLines) {
    page.drawText(line, { x, y: cy, size, font, color });
  }
  return cy;
}

function truncateToWidth(font, text, size, maxWidth) {
  const value = pdfSafe(text);
  if (!value || !font || !maxWidth) return value;
  if (font.widthOfTextAtSize(value, size) <= maxWidth) return value;
  let out = value;
  while (out.length > 1 && font.widthOfTextAtSize(`${out}…`, size) > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

function resolveOrderNo(fields, orderNumber) {
  const fromDb = pdfSafe(orderNumber);
  if (fromDb) return fromDb;
  const fromPortal = pdfSafe(fields.orderId || fields.reference);
  if (fromPortal && fromPortal !== "0") return fromPortal;
  return "";
}

async function embedImages(pdfDoc, images) {
  let trackingBarcodeImg = null;
  let orderBarcodeImg = null;
  let logoImg = null;
  let qrImg = null;
  try {
    if (images.trackingBarcode) {
      trackingBarcodeImg = await pdfDoc.embedPng(dataUriToBytes(images.trackingBarcode));
    }
  } catch {
    trackingBarcodeImg = null;
  }
  try {
    if (images.orderBarcode) {
      const bytes = dataUriToBytes(images.orderBarcode);
      orderBarcodeImg = images.orderBarcode.includes("image/jpeg")
        ? await pdfDoc.embedJpg(bytes)
        : await pdfDoc.embedPng(bytes);
    }
  } catch {
    orderBarcodeImg = null;
  }
  try {
    if (images.logoBytes?.length) {
      logoImg = await pdfDoc.embedPng(images.logoBytes);
    } else if (images.logo) {
      const bytes = dataUriToBytes(images.logo);
      logoImg = String(images.logo).includes("image/png")
        ? await pdfDoc.embedPng(bytes)
        : await pdfDoc.embedJpg(bytes);
    }
  } catch {
    logoImg = null;
  }
  try {
    if (images.qr) qrImg = await pdfDoc.embedPng(dataUriToBytes(images.qr));
  } catch {
    qrImg = null;
  }
  return { trackingBarcodeImg, orderBarcodeImg, logoImg, qrImg };
}

function cityCode(city) {
  const raw = String(city || "").trim();
  if (!raw) return "PK";
  const key = raw.toLowerCase();
  if (CITY_CODES[key]) return CITY_CODES[key];
  const compact = key.replace(/[^a-z]/g, "");
  const hit = Object.keys(CITY_CODES).find((k) => compact.startsWith(k.replace(/\s/g, "")) || k.startsWith(compact));
  if (hit) return CITY_CODES[hit];
  return (compact.slice(0, 3) || "PK").toUpperCase();
}

function sectionHeader(page, fonts, x, y, w, h, title) {
  const { font, bold } = fonts;
  page.drawRectangle({
    x,
    y: y - h,
    width: w,
    height: h,
    color: rgb(0.88, 0.9, 0.93),
    borderColor: rgb(0.55, 0.55, 0.55),
    borderWidth: 0.5,
  });
  page.drawText(title, {
    x: x + 4,
    y: y - h + 3.5,
    size: 7,
    font: bold,
    color: rgb(0.15, 0.15, 0.15),
  });
}

function cellBorder(page, x, y, w, h) {
  page.drawRectangle({
    x,
    y: y - h,
    width: w,
    height: h,
    borderColor: rgb(0.55, 0.55, 0.55),
    borderWidth: 0.5,
    color: undefined,
  });
}

/**
 * PostEx-style airbill: logo + barcodes header, 3 info columns, order-details footer.
 * Fills the allocated slot completely (equal thirds of A4).
 */
function drawAirbillIntoPage(page, fonts, images, fields, orderNo, region) {
  const { font, bold } = fonts;
  const { trackingBarcodeImg, orderBarcodeImg, logoImg, qrImg } = images;
  const { x: ox, y: oy, width: rw, height: rh } = region;
  const pad = 6;

  // Outer border fills full slot
  page.drawRectangle({
    x: ox,
    y: oy,
    width: rw,
    height: rh,
    borderColor: rgb(0.1, 0.1, 0.1),
    borderWidth: 1.2,
    color: rgb(1, 1, 1),
  });

  const innerX = ox + pad;
  const innerW = rw - pad * 2;
  const top = oy + rh - pad;
  const orderDisplay = orderNo || pdfSafe(fields.orderId) || "-";
  const tracking = pdfSafe(fields.tracking) || "-";
  const dest = pdfSafe(fields.destination) || "-";
  const origin = pdfSafe(fields.origin) || CRAZZYCARS_SHIPPER.originCity;
  const code = cityCode(dest);

  // --- HEADER: logo | order barcode | tracking barcode | city code ---
  const headerH = 48;
  let y = top;

  // Logo / brand — CrazzyCars.pk only
  if (logoImg) {
    const lw = 64;
    const lh = Math.min(26, (logoImg.height / logoImg.width) * lw);
    page.drawImage(logoImg, {
      x: innerX,
      y: y - lh - 2,
      width: lw,
      height: lh,
    });
  } else {
    page.drawText("CrazzyCars.pk", {
      x: innerX,
      y: y - 14,
      size: 11,
      font: bold,
      color: rgb(0.77, 0.12, 0.12),
    });
  }
  page.drawText("crazzycars.pk", {
    x: innerX,
    y: y - 30,
    size: 6.5,
    font,
    color: rgb(0.35, 0.35, 0.35),
  });
  const courierLabel = pdfSafe(fields.courier) || "Courier";
  page.drawText(
    truncateToWidth(font, `Via ${courierLabel}`, 6.5, 66),
    {
      x: innerX,
      y: y - 40,
      size: 6.5,
      font: bold,
      color: rgb(0.25, 0.25, 0.25),
    }
  );

  // Order Ref barcode (distinct from tracking — never reuse tracking barcode)
  const orderBarX = innerX + 70;
  const orderBarW = 120;
  if (orderBarcodeImg) {
    page.drawImage(orderBarcodeImg, {
      x: orderBarX,
      y: y - 28,
      width: orderBarW,
      height: 22,
    });
  }
  page.drawText(
    truncateToWidth(bold, `Order Ref: ${orderDisplay}`, 7.5, orderBarW + 10),
    {
      x: orderBarX,
      y: y - 40,
      size: 7.5,
      font: bold,
    }
  );

  // Tracking barcode
  const trackBarX = orderBarX + 135;
  const trackBarW = 130;
  if (trackingBarcodeImg) {
    page.drawImage(trackingBarcodeImg, {
      x: trackBarX,
      y: y - 28,
      width: trackBarW,
      height: 22,
    });
  }
  page.drawText(
    truncateToWidth(bold, `Tracking No: ${tracking}`, 7.5, trackBarW + 8),
    {
      x: trackBarX,
      y: y - 40,
      size: 7.5,
      font: bold,
    }
  );

  // Large city code (PostEx style)
  const codeSize = 28;
  const codeW = bold.widthOfTextAtSize(code, codeSize);
  page.drawText(code, {
    x: ox + rw - pad - codeW - 4,
    y: y - 34,
    size: codeSize,
    font: bold,
    color: rgb(0.05, 0.05, 0.05),
  });

  y = top - headerH;
  page.drawLine({
    start: { x: ox + 1, y },
    end: { x: ox + rw - 1, y },
    thickness: 0.7,
    color: rgb(0.4, 0.4, 0.4),
  });

  // --- BODY: 3 columns ---
  const footerH = 38; // header + up to 2 lines of order items
  const bodyTop = y;
  const bodyBottom = oy + pad + footerH;
  const bodyH = bodyTop - bodyBottom;
  const colGap = 3;
  const col1W = Math.floor(innerW * 0.36);
  const col3W = Math.floor(innerW * 0.28);
  const col2W = innerW - col1W - col3W - colGap * 2;
  const c1x = innerX;
  const c2x = c1x + col1W + colGap;
  const c3x = c2x + col2W + colGap;

  // Column outlines
  cellBorder(page, c1x, bodyTop, col1W, bodyH);
  cellBorder(page, c2x, bodyTop, col2W, bodyH);
  cellBorder(page, c3x, bodyTop, col3W, bodyH);

  const hdrH = 12;
  // Col1: Consignee + Shipper
  sectionHeader(page, fonts, c1x, bodyTop, col1W, hdrH, "Consignee Information");
  let cy = bodyTop - hdrH - 8;
  const labelSize = 6.5;
  const valSize = 8;
  const leftPad = 4;
  const maxW1 = col1W - 10;

  page.drawText("Name:", { x: c1x + leftPad, y: cy, size: labelSize, font, color: rgb(0.35, 0.35, 0.35) });
  page.drawText(truncateToWidth(bold, fields.consigneeName || "-", valSize, maxW1 - 28), {
    x: c1x + leftPad + 28,
    y: cy,
    size: valSize,
    font: bold,
  });
  cy -= 11;
  page.drawText("Contact:", { x: c1x + leftPad, y: cy, size: labelSize, font, color: rgb(0.35, 0.35, 0.35) });
  page.drawText(truncateToWidth(bold, fields.consigneePhone || "-", valSize, maxW1 - 36), {
    x: c1x + leftPad + 36,
    y: cy,
    size: valSize,
    font: bold,
  });
  cy -= 11;
  page.drawText("Delivery Address:", {
    x: c1x + leftPad,
    y: cy,
    size: labelSize,
    font,
    color: rgb(0.35, 0.35, 0.35),
  });
  cy -= 9;
  // drawText returns the baseline of the last line drawn — leave room for descenders
  // so the Shipper header never covers the end of the customer's address.
  const addrLastBaseline = drawText(page, fields.consigneeAddress, c1x + leftPad, cy, {
    size: 7.5,
    font,
    maxWidth: maxW1,
    lineHeight: 9,
    maxLines: 4,
  });
  cy = addrLastBaseline - 6;
  sectionHeader(page, fonts, c1x, cy, col1W, hdrH, "Shipper Information");
  cy -= hdrH + 8;
  page.drawText("Name:", { x: c1x + leftPad, y: cy, size: labelSize, font, color: rgb(0.35, 0.35, 0.35) });
  page.drawText(truncateToWidth(bold, CRAZZYCARS_SHIPPER.company, valSize, maxW1 - 28), {
    x: c1x + leftPad + 28,
    y: cy,
    size: valSize,
    font: bold,
  });
  cy -= 10;
  page.drawText("Contact:", { x: c1x + leftPad, y: cy, size: labelSize, font, color: rgb(0.35, 0.35, 0.35) });
  page.drawText(truncateToWidth(font, fields.shipperPhone || CRAZZYCARS_SHIPPER.phoneDisplay, valSize, maxW1 - 36), {
    x: c1x + leftPad + 36,
    y: cy,
    size: valSize,
    font,
  });
  cy -= 10;
  page.drawText("Pickup Address:", {
    x: c1x + leftPad,
    y: cy,
    size: labelSize,
    font,
    color: rgb(0.35, 0.35, 0.35),
  });
  cy -= 9;
  drawText(page, fields.pickup || CRAZZYCARS_SHIPPER.pickup, c1x + leftPad, cy, {
    size: 7,
    font,
    maxWidth: maxW1,
    lineHeight: 8.5,
    maxLines: 3,
  });

  // Col2: Shipment Information + Remarks
  sectionHeader(page, fonts, c2x, bodyTop, col2W, hdrH, "Shipment Information");
  let my = bodyTop - hdrH - 8;
  const shipRows = [
    ["Courier:", courierLabel],
    ["Pieces:", pdfSafe(fields.pieces) || "1"],
    ["Order Ref:", orderDisplay],
    ["Tracking No:", tracking],
    ["Origin:", origin.toUpperCase()],
    ["Destination:", dest.toUpperCase()],
    ["Return City:", origin.toUpperCase()],
  ];
  const shipValMax = col2W - 10 - 58;
  for (const [k, v] of shipRows) {
    page.drawText(k, { x: c2x + leftPad, y: my, size: labelSize, font, color: rgb(0.35, 0.35, 0.35) });
    page.drawText(truncateToWidth(bold, v, 7.5, shipValMax), {
      x: c2x + leftPad + 58,
      y: my,
      size: 7.5,
      font: bold,
    });
    my -= 11;
  }
  my -= 4;
  page.drawLine({
    start: { x: c2x + 2, y: my + 6 },
    end: { x: c2x + col2W - 2, y: my + 6 },
    thickness: 0.4,
    color: rgb(0.7, 0.7, 0.7),
  });
  sectionHeader(page, fonts, c2x, my + hdrH, col2W, hdrH, "Remarks");
  my -= 8;
  let instr = String(fields.instructions || "");
  const itemsIdx = instr.indexOf("| Items:");
  if (itemsIdx > 0) instr = instr.slice(0, itemsIdx).trim();
  if (!instr) instr = "Call customer before delivery. Do not leave parcel unattended. Allow to Open";
  drawText(page, instr, c2x + leftPad, my, {
    size: 7,
    font,
    maxWidth: col2W - 10,
    lineHeight: 8.5,
    maxLines: 5,
  });

  // Col3: Order Information + QR + Amount/Date/Type
  sectionHeader(page, fonts, c3x, bodyTop, col3W, hdrH, "Order Information");
  let oy3 = bodyTop - hdrH - 6;
  const qrSize = 58;
  const qrX = c3x + (col3W - qrSize) / 2;
  if (qrImg) {
    page.drawRectangle({
      x: qrX - 2,
      y: oy3 - qrSize - 2,
      width: qrSize + 4,
      height: qrSize + 4,
      color: rgb(1, 1, 1),
    });
    page.drawImage(qrImg, {
      x: qrX,
      y: oy3 - qrSize,
      width: qrSize,
      height: qrSize,
    });
    oy3 -= qrSize + 10;
  } else {
    oy3 -= 8;
  }

  const amount = pdfSafe(fields.cod) || "0";
  page.drawText("Amount:", {
    x: c3x + leftPad,
    y: oy3,
    size: labelSize,
    font,
    color: rgb(0.35, 0.35, 0.35),
  });
  page.drawText(`${amount}/-`, {
    x: c3x + leftPad + 40,
    y: oy3,
    size: 11,
    font: bold,
    color: rgb(0.75, 0.05, 0.05),
  });
  oy3 -= 13;
  page.drawText("Date:", {
    x: c3x + leftPad,
    y: oy3,
    size: labelSize,
    font,
    color: rgb(0.35, 0.35, 0.35),
  });
  page.drawText(pdfSafe(fields.date) || "-", {
    x: c3x + leftPad + 28,
    y: oy3,
    size: valSize,
    font: bold,
  });
  oy3 -= 12;
  page.drawText("Order Type:", {
    x: c3x + leftPad,
    y: oy3,
    size: labelSize,
    font,
    color: rgb(0.35, 0.35, 0.35),
  });
  page.drawText(
    truncateToWidth(bold, fields.services || fields.bookingType || "Overnight", valSize, col3W - 60),
    {
      x: c3x + leftPad + 50,
      y: oy3,
      size: valSize,
      font: bold,
    }
  );

  // --- FOOTER: Order Details ---
  const footTop = bodyBottom;
  page.drawLine({
    start: { x: ox + 1, y: footTop },
    end: { x: ox + rw - 1, y: footTop },
    thickness: 0.7,
    color: rgb(0.4, 0.4, 0.4),
  });
  sectionHeader(page, fonts, innerX, footTop, innerW, hdrH, "Order Details");
  drawText(page, fields.product || "Car accessories", innerX + 4, footTop - hdrH - 8, {
    size: 8,
    font,
    maxWidth: innerW - 8,
    lineHeight: 9.5,
    maxLines: 2,
  });

  return { contentBottom: oy, usedHeight: rh };
}

/** PostEx parcels use the QR label; Run Courier carriers (Leopards, Trax…) keep their barcode label. */
export function usesQrLabel(fields) {
  return /^postex$/i.test(String(fields?.courier || "").trim()) && Boolean(pdfSafe(fields?.tracking));
}

/**
 * Draw a QR as vector squares (sharp at any printer quality, no image scaling).
 * The text is the bare tracking number, exactly like PostEx's own label: a link would make
 * the courier's scanner read a web address instead of the parcel. 14 digits fit the smallest
 * QR (21x21) even at the highest error correction, so every square is as big as possible.
 */
function drawQr(page, text, x, y, size) {
  const { modules } = QRCode.create(String(text), { errorCorrectionLevel: "H" });
  const n = modules.size;
  const m = size / n;
  let path = "";
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (!modules.get(r, c)) continue;
      let run = 1;
      while (c + run < n && modules.get(r, c + run)) run += 1;
      path += `M${c * m} ${r * m}h${run * m}v${m}h${-run * m}z`;
      c += run;
    }
  }
  // SVG y runs downwards from the top-left corner.
  page.drawSvgPath(path, { x, y: y + size, color: rgb(0, 0, 0), borderWidth: 0 });
}

/**
 * PostEx airbill: one large tracking QR, no barcodes. Same slot size as before (3 per A4).
 * Header (logo, tracking number, city code) | customer + shipper | order | QR | items.
 */
function drawQrAirbillIntoPage(page, fonts, images, fields, orderNo, region) {
  const { font, bold } = fonts;
  const { logoImg } = images;
  const { x: ox, y: oy, width: rw, height: rh } = region;
  const pad = 6;
  const grey = rgb(0.35, 0.35, 0.35);
  const innerX = ox + pad;
  const innerW = rw - pad * 2;
  const top = oy + rh - pad;
  const orderDisplay = orderNo || pdfSafe(fields.orderId) || "-";
  const tracking = pdfSafe(fields.tracking);
  const dest = pdfSafe(fields.destination) || "-";
  const origin = pdfSafe(fields.origin) || CRAZZYCARS_SHIPPER.originCity;
  const hdrH = 12;
  const leftPad = 5;

  page.drawRectangle({
    x: ox, y: oy, width: rw, height: rh,
    borderColor: rgb(0.1, 0.1, 0.1), borderWidth: 1.2, color: rgb(1, 1, 1),
  });

  // --- HEADER ---
  const headerH = 42;
  if (logoImg) {
    const lw = 72;
    const lh = Math.min(28, (logoImg.height / logoImg.width) * lw);
    page.drawImage(logoImg, { x: innerX + 2, y: top - lh, width: lw, height: lh });
  } else {
    page.drawText("CrazzyCars.pk", { x: innerX + 2, y: top - 16, size: 11, font: bold, color: rgb(0.77, 0.12, 0.12) });
  }
  page.drawText("Via PostEx", { x: innerX + 2, y: top - 37, size: 7.5, font: bold, color: rgb(0.25, 0.25, 0.25) });

  const headX = innerX + 96;
  page.drawText("Tracking No", { x: headX, y: top - 8, size: 7, font, color: grey });
  page.drawText(truncateToWidth(bold, tracking, 19, 200), { x: headX, y: top - 26, size: 19, font: bold });
  page.drawText(truncateToWidth(bold, `Order Ref: ${orderDisplay}`, 7.5, 200), { x: headX, y: top - 37, size: 7.5, font: bold });

  const code = cityCode(dest);
  page.drawText(code, {
    x: ox + rw - pad - bold.widthOfTextAtSize(code, 32) - 4,
    y: top - 31,
    size: 32,
    font: bold,
    color: rgb(0.05, 0.05, 0.05),
  });

  // --- BODY ---
  const bodyTop = top - headerH;
  const footerH = 36;
  const bodyBottom = oy + pad + footerH;
  const bodyH = bodyTop - bodyBottom;
  const gap = 3;
  const c3w = 176;
  const c1w = Math.floor((innerW - c3w - gap * 2) * 0.54);
  const c2w = innerW - c3w - c1w - gap * 2;
  const c1x = innerX;
  const c2x = c1x + c1w + gap;
  const c3x = c2x + c2w + gap;
  cellBorder(page, c1x, bodyTop, c1w, bodyH);
  cellBorder(page, c2x, bodyTop, c2w, bodyH);
  cellBorder(page, c3x, bodyTop, c3w, bodyH);

  const row = (x, y, label, value, { labelW, width, size = 8, strong = true }) => {
    page.drawText(label, { x, y, size: 7, font, color: grey });
    const f = strong ? bold : font;
    page.drawText(truncateToWidth(f, value || "-", size, width - labelW), { x: x + labelW, y, size, font: f });
  };

  // Customer, then shipper
  const w1 = c1w - leftPad * 2;
  const tx1 = c1x + leftPad;
  sectionHeader(page, fonts, c1x, bodyTop, c1w, hdrH, "Consignee Information");
  let y1 = bodyTop - hdrH - 11;
  row(tx1, y1, "Name:", fields.consigneeName, { labelW: 32, width: w1, size: 9.5 });
  y1 -= 13;
  row(tx1, y1, "Contact:", fields.consigneePhone, { labelW: 32, width: w1, size: 10.5 });
  y1 -= 11;
  page.drawText("Delivery Address:", { x: tx1, y: y1, size: 7, font, color: grey });
  y1 = drawText(page, fields.consigneeAddress, tx1, y1 - 10, {
    size: 8.5, font, maxWidth: w1, lineHeight: 9.5, maxLines: 6,
  });
  const shipTop = Math.min(y1 - 6, bodyBottom + 56);
  sectionHeader(page, fonts, c1x, shipTop, c1w, hdrH, "Shipper Information");
  let ys = shipTop - hdrH - 10;
  row(tx1, ys, "Name:", CRAZZYCARS_SHIPPER.company, { labelW: 32, width: w1 });
  ys -= 11;
  row(tx1, ys, "Contact:", fields.shipperPhone || CRAZZYCARS_SHIPPER.phoneDisplay, { labelW: 32, width: w1 });
  ys -= 11;
  row(tx1, ys, "Pickup:", fields.pickup || CRAZZYCARS_SHIPPER.pickup, { labelW: 32, width: w1, strong: false });

  // Order: amount first, it is what the rider collects
  const w2 = c2w - leftPad * 2;
  const tx2 = c2x + leftPad;
  sectionHeader(page, fonts, c2x, bodyTop, c2w, hdrH, "Order Information");
  let y2 = bodyTop - hdrH - 18;
  page.drawText("Amount:", { x: tx2, y: y2, size: 7, font, color: grey });
  page.drawText(truncateToWidth(bold, `${pdfSafe(fields.cod) || "0"}/-`, 17, w2 - 32), {
    x: tx2 + 32, y: y2, size: 17, font: bold, color: rgb(0.75, 0.05, 0.05),
  });
  y2 -= 15;
  for (const [label, value] of [
    ["Order Type:", fields.services || fields.bookingType || "Normal"],
    ["Pieces:", pdfSafe(fields.pieces) || "1"],
    ["Date:", pdfSafe(fields.date)],
    ["Destination:", dest.toUpperCase()],
    ["Return City:", origin.toUpperCase()],
  ]) {
    row(tx2, y2, label, value, { labelW: 46, width: w2 });
    y2 -= 11;
  }
  sectionHeader(page, fonts, c2x, y2 + 5, c2w, hdrH, "Remarks");
  let instr = String(fields.instructions || "");
  const itemsIdx = instr.indexOf("| Items:");
  if (itemsIdx > 0) instr = instr.slice(0, itemsIdx).trim();
  if (!instr) instr = DEFAULT_POSTEX_REMARKS;
  drawText(page, instr, tx2, y2 + 5 - hdrH - 9, { size: 7.5, font, maxWidth: w2, lineHeight: 8.8, maxLines: 5 });

  // QR with a clear white margin of 4 squares on every side (needed for fast scanning)
  // 90pt = 32 mm (owner asked for a little smaller than the first 40 mm version).
  const qrSize = 90;
  const quiet = (qrSize / 21) * 4;
  // QR + margin + number, centred in the column
  const qrTop = bodyTop - Math.max(quiet, (bodyH - (qrSize + quiet + 9)) / 2);
  drawQr(page, tracking, c3x + (c3w - qrSize) / 2, qrTop - qrSize, qrSize);
  const tnSize = 12;
  const tn = truncateToWidth(bold, tracking, tnSize, c3w - 8);
  page.drawText(tn, {
    x: c3x + (c3w - bold.widthOfTextAtSize(tn, tnSize)) / 2,
    y: qrTop - qrSize - quiet - 6,
    size: tnSize,
    font: bold,
  });

  // --- FOOTER ---
  sectionHeader(page, fonts, innerX, bodyBottom, innerW, hdrH, "Order Details");
  drawText(page, fields.product || "Car accessories", innerX + 4, bodyBottom - hdrH - 9, {
    size: 8, font, maxWidth: innerW - 8, lineHeight: 9.5, maxLines: 2,
  });

  return { contentBottom: oy, usedHeight: rh };
}

async function prepareAirbillAssets(pdfDoc, html, orderNo) {
  const images = extractDataImages(html);
  if (orderNo && orderNo !== "-") {
    images.orderBarcode = await fetchPortalBarcodeDataUri(orderNo);
  }
  images.logoBytes = await loadCrazzyCarsLogoBytes();
  return embedImages(pdfDoc, images);
}

async function makeQrDataUri(text) {
  const value = String(text || "").trim();
  if (!value) return null;
  try {
    return await QRCode.toDataURL(value, {
      type: "image/png",
      margin: 1,
      width: 256,
      errorCorrectionLevel: "M",
    });
  } catch {
    return null;
  }
}

/** Assets for order-built airbills (no courier HTML / no courier logo). */
async function prepareFieldAirbillAssets(pdfDoc, { tracking, orderNo, qrPayload }) {
  const images = {
    trackingBarcode: await fetchPortalBarcodeDataUri(tracking),
    orderBarcode: await fetchPortalBarcodeDataUri(orderNo),
    logo: null,
    logoBytes: await loadCrazzyCarsLogoBytes(),
    qr: await makeQrDataUri(qrPayload || tracking || orderNo),
  };
  return embedImages(pdfDoc, images);
}

function formatAirbillDate(d = new Date()) {
  const dt = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(dt.getTime())) {
    const now = new Date();
    return `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()}`;
  }
  return `${String(dt.getDate()).padStart(2, "0")}/${String(dt.getMonth() + 1).padStart(2, "0")}/${dt.getFullYear()}`;
}

function formatCodAmount(n) {
  const v = Math.max(0, Number(n) || 0);
  return v.toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Map a store Order (+ tracking) into airbill draw fields.
 * Shipper is always CrazzyCars.pk NAP — never PostEx merchant profile address.
 */
export function airbillFieldsFromOrder(order, opts = {}) {
  const addr = order?.shippingAddress || {};
  const customer = order?.customer || {};
  const items = Array.isArray(order?.items) ? order.items : [];
  // Whole item names only; anything that will not fit becomes "+N more" so the packer
  // never thinks a 6-item parcel holds 3.
  const lines = items.map(
    (i) => `${Math.max(1, Number(i.quantity) || 1)}x ${String(i.name || "Item").trim()}`
  );
  let product = "";
  for (let k = 0; k < lines.length; k++) {
    const next = product ? `${product}, ${lines[k]}` : lines[k];
    const rest = lines.length - k - 1;
    if (next.length > 290 - (rest ? 10 : 0) && product) {
      product = `${product} +${lines.length - k} more`;
      break;
    }
    product = next;
  }
  product = product || "Car accessories";
  const pieces =
    Math.max(
      1,
      Math.round(
        Number(opts.pieces) ||
          items.reduce((s, i) => s + Math.max(1, Number(i.quantity) || 1), 0) ||
          1
      )
    ) || 1;
  const consigneeName =
    String(addr.name || "").trim() ||
    [customer.firstName, customer.lastName].filter(Boolean).join(" ").trim() ||
    String(customer.name || "").trim() ||
    "Customer";
  const consigneePhone = String(resolveOrderPhone(order) || addr.phone || customer.phone || "").trim();
  const consigneeAddress = [
    addr.addressLine1 || addr.street || addr.address,
    addr.addressLine2,
    addr.area || addr.colony,
    addr.city,
  ]
    .map((x) => String(x || "").trim())
    .filter(Boolean)
    .join(", ");
  const destination = String(addr.city || addr.state || "").trim() || "Pakistan";
  const tracking =
    String(opts.trackingNumber || order?.trackingNumber || order?.tracking?.number || "").trim();
  const orderId = String(order?.orderNumber || order?._id || "").trim();
  const cod = resolvePostexCodAmount(order, opts.bookingOptions || {}, opts.settingsCourier || {});
  const instructions =
    String(opts.remarks || "").trim() ||
    String(order?.courierRemarks || "").trim() ||
    DEFAULT_POSTEX_REMARKS;
  const orderCarrier = String(order?.courier || order?.tracking?.carrier || "").trim();
  const optsCourier = String(opts.courier || "").trim();
  const rcApi = String(opts.runCourierApi || order?.runCourierApi || "").trim();
  const explicitPostex =
    /postex/i.test(optsCourier) || (/postex/i.test(orderCarrier) && !rcApi);
  // Trax/Digi CNs are also 10+ digits — never classify as PostEx when Select API is set.
  const isPostexShipment =
    explicitPostex || (/^\d{10,}$/.test(tracking) && !rcApi && !/trax|tcs|m&p|mnp|leopard|daewoo|ahl/i.test(orderCarrier));
  const courier = normalizeCourierLabel(optsCourier || orderCarrier || rcApi || "", {
    tracking,
    // PostEx shipments must not inherit a leftover Leopard2 Select API.
    runCourierApi: isPostexShipment ? "" : rcApi,
  });

  return {
    tracking,
    date: formatAirbillDate(opts.date || order?.shippedAt || order?.updatedAt || new Date()),
    services: String(opts.orderType || (isPostexShipment ? "Normal" : "") || "Normal").trim() || "Normal",
    origin: CRAZZYCARS_SHIPPER.originCity,
    destination,
    weight: "",
    bookingType: "Normal",
    company: CRAZZYCARS_SHIPPER.company,
    shipperPhone: CRAZZYCARS_SHIPPER.phoneDisplay,
    pickup: CRAZZYCARS_SHIPPER.pickup,
    consigneeName,
    consigneePhone,
    consigneeAddress,
    reference: orderId,
    orderId,
    cod: formatCodAmount(cod),
    pieces: String(pieces),
    product: scrubForeignBrand(product) || "Car accessories",
    instructions: scrubForeignBrand(instructions),
    courier,
  };
}

/**
 * Build branded CrazzyCars.pk airbill PDF(s) from field objects (PostEx + Run Courier).
 * @param {Array<{ fields: object, orderNumber?: string }>} items
 */
export async function buildStoreAirbillsPdf(items = []) {
  const list = (Array.isArray(items) ? items : []).filter((i) => i?.fields?.tracking || i?.fields?.orderId);
  if (!list.length) {
    return { success: false, error: "No airbills to build." };
  }

  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const labelW = A4_W - SIDE_MARGIN * 2;
  let trackingNumber = "";
  let page = null;
  let slot = 0;

  for (const item of list) {
    const fields = {
      ...item.fields,
      company: CRAZZYCARS_SHIPPER.company,
      shipperPhone: CRAZZYCARS_SHIPPER.phoneDisplay,
      pickup: CRAZZYCARS_SHIPPER.pickup,
      origin: CRAZZYCARS_SHIPPER.originCity,
    };
    const orderNo = String(item.orderNumber || fields.orderId || fields.reference || "").trim() || "-";
    const qrLabel = usesQrLabel(fields);
    const embedded = qrLabel
      ? await embedImages(pdfDoc, { logoBytes: await loadCrazzyCarsLogoBytes() })
      : await prepareFieldAirbillAssets(pdfDoc, {
          tracking: fields.tracking,
          orderNo,
          qrPayload: fields.tracking
            ? `https://crazzycars.pk/track-order?q=${encodeURIComponent(fields.tracking)}`
            : orderNo,
        });
    if (!trackingNumber) trackingNumber = fields.tracking || "";

    if (!page || slot >= LABELS_PER_PAGE) {
      page = pdfDoc.addPage([A4_W, A4_H]);
      slot = 0;
    }

    const regionY = A4_H - PAGE_MARGIN - (slot + 1) * LABEL_H - slot * LABEL_GAP;
    (qrLabel ? drawQrAirbillIntoPage : drawAirbillIntoPage)(
      page,
      { font, bold },
      embedded,
      fields,
      orderNo,
      { x: SIDE_MARGIN, y: regionY, width: labelW, height: LABEL_H }
    );
    slot += 1;
  }

  if (!pdfDoc.getPageCount()) {
    return { success: false, error: "Could not build any airbill pages." };
  }

  const bytes = await pdfDoc.save();
  return {
    success: true,
    pdf: Buffer.from(bytes),
    trackingNumber,
    count: list.length,
  };
}

/**
 * Single airbill on a full A4 page (PostEx print behaviour).
 * Label sits in the top third; empty slots below so A4 paper + 100% scale match PostEx.
 * @param {string} invoiceLink
 * @param {{ orderNumber?: string }} [opts]
 */
export async function buildRunCourierAirbillPdf(invoiceLink, opts = {}) {
  return buildRunCourierAirbillsPdf([
    {
      invoiceLink,
      orderNumber: opts.orderNumber,
      runCourierApi: opts.runCourierApi,
    },
  ]);
}

/**
 * Build A4 PDF(s) with exactly 3 PostEx-style airbills per page (equal slots, full page).
 * @param {Array<{ invoiceLink: string, orderNumber?: string, runCourierApi?: string }>} items
 */
export async function buildRunCourierAirbillsPdf(items = []) {
  const list = (Array.isArray(items) ? items : []).filter((i) => i?.invoiceLink);
  if (!list.length) {
    return { success: false, error: "No airbills to build." };
  }

  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const labelW = A4_W - SIDE_MARGIN * 2;
  let trackingNumber = "";
  let page = null;
  let slot = 0;

  for (const item of list) {
    const prepared = await prepareRunCourierInvoiceHtml(item.invoiceLink);
    if (!prepared.success || !prepared.html) continue;
    const fields = parseAirbillFields(prepared.html);
    fields.courier = normalizeCourierLabel(fields.courier || "", {
      tracking: fields.tracking || "",
      runCourierApi: item.runCourierApi || "",
    });
    const orderNo = resolveOrderNo(fields, item.orderNumber);
    const qrLabel = usesQrLabel(fields);
    const embedded = await prepareAirbillAssets(pdfDoc, prepared.html, orderNo);
    if (!trackingNumber) trackingNumber = fields.tracking || "";

    if (!page || slot >= LABELS_PER_PAGE) {
      page = pdfDoc.addPage([A4_W, A4_H]);
      slot = 0;
    }

    const regionY = A4_H - PAGE_MARGIN - (slot + 1) * LABEL_H - slot * LABEL_GAP;
    (qrLabel ? drawQrAirbillIntoPage : drawAirbillIntoPage)(
      page,
      { font, bold },
      embedded,
      fields,
      orderNo,
      { x: SIDE_MARGIN, y: regionY, width: labelW, height: LABEL_H }
    );
    slot += 1;
  }

  if (!pdfDoc.getPageCount()) {
    return { success: false, error: "Could not build any airbill pages." };
  }

  const bytes = await pdfDoc.save();
  return {
    success: true,
    pdf: Buffer.from(bytes),
    trackingNumber,
    count: list.length,
  };
}
