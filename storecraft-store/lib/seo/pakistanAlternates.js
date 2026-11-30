/**
 * Pakistan-market locale / hreflang helpers (en-PK).
 * Single English storefront serving PK — x-default mirrors en-PK.
 */

export const PK_OG_LOCALE = "en_PK";
export const PK_HTML_LANG = "en-PK";
export const PK_HREFLANG = "en-PK";

/**
 * @param {string} canonicalUrl absolute canonical for the page
 * @returns {{ canonical: string, languages: Record<string, string> }}
 */
export function pakistanAlternates(canonicalUrl) {
  const url = String(canonicalUrl || "").trim();
  return {
    canonical: url,
    languages: {
      [PK_HREFLANG]: url,
      "x-default": url,
    },
  };
}
