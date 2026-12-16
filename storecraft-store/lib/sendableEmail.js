/**
 * Is this an address we can really email? Same file in storecraft-store and storecraft-admin
 * (tests/review-requests.test.mjs checks they match).
 */
const FAKE_DOMAINS = /(^|\.)(example\.(com|org|net)|test|invalid|localhost|mailinator\.com)$/i;

/** Rejects guest placeholders and typos like "@gmail" or "@gmail.c". */
export function isSendableEmail(email) {
  const e = String(email || "").trim().toLowerCase();
  if (!e || /^(guest|invoice)\+/.test(e) || e.includes("@guest.") || e.length > 160) return false;
  const m = /^[a-z0-9._%+-]+@([a-z0-9-]+(?:\.[a-z0-9-]+)*\.([a-z]{2,24}))$/.exec(e);
  if (!m) return false;
  const domain = m[1];
  if (FAKE_DOMAINS.test(domain)) return false;
  if (/^(gmail|yahoo|hotmail|outlook)\.(c|co|cm|om|con)$/.test(domain)) return false;
  return true;
}
