/**
 * Orders list columns (no React): shared by the table, the Columns menu and tests.
 */

/**
 * Every column the list can show, in priority order (earlier ones stay when space is short).
 * `min` is the narrowest the column reads well at; `default: false` = off until picked.
 */
export const ORDER_COLUMNS = [
  { id: "order", label: "Order", min: 144, always: true, sort: "number" },
  { id: "customer", label: "Customer", min: 112, sort: "customer" },
  { id: "total", label: "Total", min: 88, align: "right", sort: "total" },
  { id: "payment", label: "Payment status", head: "Payment", min: 140 },
  { id: "fulfillment", label: "Fulfillment status", head: "Fulfillment", min: 110 },
  { id: "date", label: "Date", min: 148, sort: "date" },
  { id: "channel", label: "Came from", min: 110 },
  { id: "reply", label: "Customer reply", head: "Reply", min: 88 },
  { id: "delivery", label: "Delivery status", head: "Delivery", min: 120 },
  { id: "items", label: "Items", min: 68 },
  { id: "waiting", label: "Waiting", min: 84, default: false },
  { id: "city", label: "City", min: 104, default: false },
  { id: "phone", label: "Phone", min: 124, default: false },
  { id: "method", label: "Courier", min: 104, default: false },
  { id: "paymethod", label: "Payment method", min: 124, default: false },
  { id: "tags", label: "Tags", min: 120, default: false },
  { id: "device", label: "Device / IP", min: 150, default: false },
];
export const DEFAULT_COLUMNS = ORDER_COLUMNS.filter((c) => c.default !== false).map((c) => c.id);
/** Width of the tick-box column. */
export const CHECK_W = 40;

/** Which chosen columns fit in `width`, keeping priority order; the rest are folded. */
export function fitColumns(chosen, width, fit = true) {
  const cols = ORDER_COLUMNS.filter((c) => c.always || chosen.includes(c.id));
  if (!fit || !width) return { shown: cols, folded: [] };
  let used = CHECK_W;
  const shown = [];
  const folded = [];
  for (const c of cols) {
    if (c.always || used + c.min <= width) {
      shown.push(c);
      used += c.min;
    } else folded.push(c);
  }
  return { shown, folded };
}
