/**
 * Google Business Profile NAP — source of truth (owner decision 2026-11-11).
 * Organization JSON-LD, contact page, and footer CALL number use these values.
 * The one official company number is 0328 4010007 for calls and WhatsApp
 * (owner, 21 Dec 2026). The 0330 number used here before was never the shop's.
 */

export const STORE_NAP = {
  businessName: "CrazzyCars.pk",
  streetAddress: "Block A6, Phase 1, Citi Housing",
  addressLocality: "Gujranwala",
  addressRegion: "Punjab",
  postalCode: "52203",
  addressCountry: "PK",
  latitude: 32.0729838,
  longitude: 74.1939213,
  plusCode: "3GPW+5H Gujranwala",
  /** Shop / Google Business Profile line (CALL). */
  shopPhoneE164: "+923284010007",
  shopPhoneDisplay: "+92 328 4010007",
  shopPhoneLocal: "03284010007",
  /**
   * Walk-in shop hours — confirmed by the owner 11 Dec 2026:
   * Monday to Saturday 11:00–21:00, Sunday closed. (WhatsApp orders are
   * taken 24/7; that is plain text in BUSINESS_FACTS, not opening hours.)
   */
  openingHoursSpec: [
    {
      dayOfWeek: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
      ],
      opens: "11:00",
      closes: "21:00",
    },
  ],
  hoursDisplay: "Mon–Sat 11am–9pm, Sunday closed",
  /** Canonical social URLs (must 200; no opaque share links). */
  // Order matters: [0] Facebook, [1] Instagram, [2] TikTok (ContactPageView indexes them).
  // facebook.com/crazzycars.pk is an OLD duplicate page (0 followers, owner's personal
  // number) — the real page is the profile.php id below (verified 26 Nov 2026).
  sameAs: [
    // Canonical people/ URL returns 200 (profile.php id redirects 301).
    "https://www.facebook.com/people/Crazzycarspk/61587132488377/",
    "https://www.instagram.com/crazzycars.pk/",
    "https://www.tiktok.com/@crazzycars.pk",
    "https://www.linkedin.com/company/crazzycars-pk/",
  ],
  facebookUrl: "https://www.facebook.com/people/Crazzycarspk/61587132488377/",
  mapUrl: "https://g.page/r/CYWo8sid7vn5EBM",
};

/** Digits-only for tel: links (shop line). */
export function storeNapTelHref() {
  return STORE_NAP.shopPhoneE164.replace(/\D/g, "");
}
