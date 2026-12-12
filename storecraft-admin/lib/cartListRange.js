/**
 * Date window for the abandoned-carts list.
 */

/** Last-activity window for the list: any | today | 7 | 30 (days). */
export function rangeStart(range, now = new Date()) {
  if (range === "today") {
    // Pakistan day (UTC+5), matching how the shop thinks about "today".
    const pk = new Date(now.getTime() + 5 * 3600 * 1000);
    pk.setUTCHours(0, 0, 0, 0);
    return new Date(pk.getTime() - 5 * 3600 * 1000);
  }
  const days = Number(range);
  if (days === 7 || days === 30) return new Date(now.getTime() - days * 24 * 3600 * 1000);
  return null;
}
