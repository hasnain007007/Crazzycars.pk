/** Signs the owner preview link for the unpublished insights page (verified in storecraft-store/lib/insights/previewToken.js). */
import crypto from "node:crypto";

function secret() {
  return String(process.env.WA_ACTION_SECRET || "").trim() || String(process.env.JWT_SECRET || "").trim();
}

export function signInsightsPreview(ttlSec = 7 * 86_400) {
  const key = secret();
  if (!key) return "";
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const sig = crypto.createHmac("sha256", key).update(`insights-preview.${exp}`).digest("hex").slice(0, 32);
  return `${exp}.${sig}`;
}
