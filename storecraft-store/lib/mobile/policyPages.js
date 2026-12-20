/**
 * Returns and Delivery pages for the app, built from the same text as the website's
 * /returns-policy and /shipping-policy (lib/storePolicyCopy.js), so the two never differ.
 * The old copies saved as CMS pages in the database are no longer used for these.
 */
import {
  SHIPPING_POLICY_INTRO,
  getReturnsPage,
  getShippingPolicySections,
} from "@/lib/storePolicyCopy";

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function policyHtml(intro, sections = []) {
  const parts = [];
  if (intro) parts.push(`<p>${esc(intro)}</p>`);
  for (const s of sections) {
    if (s?.heading) parts.push(`<h2>${esc(s.heading)}</h2>`);
    for (const p of s?.paragraphs || []) parts.push(`<p>${esc(p)}</p>`);
    if (s?.list?.length) parts.push(`<ul>${s.list.map((li) => `<li>${esc(li)}</li>`).join("")}</ul>`);
  }
  return parts.join("\n");
}

const BUILDERS = {
  "returns-policy": () => {
    const page = getReturnsPage();
    return { title: "Returns & Refunds Policy", content: policyHtml(page.intro, page.sections) };
  },
  "shipping-policy": () => ({
    title: "Shipping Policy",
    content: policyHtml(SHIPPING_POLICY_INTRO, getShippingPolicySections()),
  }),
};

/** The page in the app's page shape, or null when the slug is not one of these policies. */
export function policyPageForApp(slug) {
  const build = BUILDERS[String(slug || "").trim()];
  if (!build) return null;
  const { title, content } = build();
  return { id: `policy-${slug}`, title, slug, content, template: "policy", seo: {} };
}
