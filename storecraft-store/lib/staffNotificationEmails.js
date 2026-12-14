/**
 * Split comma/semicolon/space-separated staff inboxes into unique addresses.
 * @param {...string} sources
 * @returns {string[]}
 */
export function parseStaffNotificationEmails(...sources) {
  const out = [];
  const seen = new Set();
  for (const src of sources) {
    for (const part of String(src || "").split(/[,;\s]+/)) {
      const email = part.trim().toLowerCase();
      if (!email.includes("@") || seen.has(email)) continue;
      if (email.includes("@guest.") || email.includes("onboarding@resend.dev")) continue;
      seen.add(email);
      out.push(email);
    }
  }
  return out;
}
