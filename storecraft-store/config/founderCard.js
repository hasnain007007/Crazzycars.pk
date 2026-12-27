/**
 * The founder's name and photo only — what the footer card needs. Kept apart from
 * founder.js (story, promises, profiles) so the footer, which runs in the browser on
 * every page, does not ship the whole founder story. founder.js builds on this.
 */
export const FOUNDER_CARD = {
  name: "Hussnain Kamran",
  firstName: "Hussnain",
  /** Real photo of the owner (from his LinkedIn, at his request). null → initials badge. Never AI. */
  photo: "/brand/founder-hussnain-kamran.jpg",
  photoAlt: "Hussnain Kamran, founder of CrazzyCars.pk",
};

export const FOUNDER_PATH = "/founder";

/** "HK" — initials badge until a real photo is added. */
export function founderInitials() {
  return FOUNDER_CARD.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}
