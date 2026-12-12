/**
 * Date windows for the invoices list, on Pakistan time (UTC+5).
 * any | today | 7 | 30 | month | lastmonth
 */
const PK_OFFSET = 5 * 3600 * 1000;

function pkMidnight(now) {
  const pk = new Date(now.getTime() + PK_OFFSET);
  pk.setUTCHours(0, 0, 0, 0);
  return pk;
}

/** @returns {{ start: Date, end?: Date } | null} */
export function invoiceRangeStart(range, now = new Date()) {
  const day = pkMidnight(now);
  const toUtc = (d) => new Date(d.getTime() - PK_OFFSET);
  if (range === "today") return { start: toUtc(day) };
  if (range === "7" || range === "30") {
    const d = new Date(day);
    d.setUTCDate(d.getUTCDate() - (Number(range) - 1));
    return { start: toUtc(d) };
  }
  if (range === "month" || range === "lastmonth") {
    const first = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), 1));
    if (range === "month") return { start: toUtc(first) };
    const prev = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() - 1, 1));
    return { start: toUtc(prev), end: toUtc(first) };
  }
  return null;
}
