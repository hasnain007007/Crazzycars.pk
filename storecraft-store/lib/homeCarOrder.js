/**
 * Order of the cars in "Shop By Your Vehicle" on the homepage (owner's choice, Dec 2026):
 * Corollas, then Civics, then Honda Citys, newest first; every other car follows in its usual order.
 * Corolla Cross is a different car (an SUV), so it stays with the others.
 */
const FIRST_CARS = [/^toyota-corolla-(?!cross)/, /^honda-civic-/, /^honda-city-/];
const FIRST_MAKES = ["toyota", "honda"];

const rankOf = (list, test) => {
  const i = list.findIndex(test);
  return i < 0 ? list.length : i;
};

export function orderHomeCars(items) {
  return (Array.isArray(items) ? items : [])
    .map((car, i) => ({ car, i, rank: rankOf(FIRST_CARS, (re) => re.test(String(car?.slug || ""))) }))
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        (a.rank < FIRST_CARS.length ? (Number(b.car.yearFrom) || 0) - (Number(a.car.yearFrom) || 0) : 0) ||
        a.i - b.i
    )
    .map((x) => x.car);
}

/** Brand buttons: Toyota and Honda first, the rest A to Z. */
export function compareHomeMakes(a, b) {
  const rank = (m) => rankOf(FIRST_MAKES, (x) => x === String(m || "").toLowerCase());
  return rank(a) - rank(b) || String(a).localeCompare(String(b));
}
