/**
 * CSV download responses for admin list pages (customers, carts, invoices, coupons).
 * Cells are guarded so text a shopper typed can't run as a spreadsheet formula.
 */
import { rowsToCsv } from "@/lib/csv";

/** Prefix cells that Excel / Sheets would treat as a formula. Phone numbers like +92… stay readable. */
export function safeCsvValue(value) {
  const s = value == null ? "" : String(value);
  if (/^[=@\t\r]/.test(s)) return `'${s}`;
  if (/^[+-]/.test(s) && !/^[+-]?[\d\s().-]+$/.test(s)) return `'${s}`;
  return s;
}

export function csvDate(d) {
  if (!d) return "";
  const t = new Date(d);
  return Number.isFinite(t.getTime()) ? t.toISOString().slice(0, 10) : "";
}

/**
 * @param {string} name file name without date or extension, e.g. "customers"
 * @param {string[]} headers
 * @param {object[]} rows objects keyed by header
 */
export function csvResponse(name, headers, rows) {
  const clean = rows.map((r) => Object.fromEntries(headers.map((h) => [h, safeCsvValue(r[h])])));
  const filename = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  // BOM so Excel opens Urdu names and the rupee sign correctly.
  return new Response(`﻿${rowsToCsv(headers, clean)}`, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
