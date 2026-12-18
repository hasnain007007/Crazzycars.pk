/**
 * Owner preview link for the unpublished insights page. Signed in the admin with the same
 * secret as review links (keep in sync with storecraft-admin/lib/insightsPreviewToken.js).
 */
import crypto from "node:crypto";

function secret() {
  return String(process.env.WA_ACTION_SECRET || "").trim() || String(process.env.JWT_SECRET || "").trim();
}

export function verifyInsightsPreview(token) {
  const key = secret();
  if (!key || !token) return false;
  const [expStr, sig] = String(token).split(".");
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000) || !sig) return false;
  const expected = crypto.createHmac("sha256", key).update(`insights-preview.${exp}`).digest("hex").slice(0, 32);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
