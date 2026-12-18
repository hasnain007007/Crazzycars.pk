import Link from "next/link";
import AboutPageView from "@/components/store/AboutPageView";
import { PageJsonLd } from "@/components/seo/PageJsonLd";
import { getServerStoreSettings } from "@/lib/serverSettings";
import { buildPageMetadata } from "@/lib/pageMetadata";
import { withSafeMetadata } from "@/lib/safeMetadata";

export const DEFAULT_ABOUT_META_TITLE =
  "About CrazzyCars.pk – Car Accessories Shop in Gujranwala";
export const DEFAULT_ABOUT_META_DESCRIPTION =
  "CrazzyCars.pk is a Gujranwala car accessories shop selling since 2023. Body kits, LEDs, mats. Cash on Delivery across Pakistan on eligible items.";

function clampMetaDescription(raw, fallback) {
  const text = String(raw || "").replace(/\s+/g, " ").trim();
  if (!text) return fallback;
  if (text.length <= 158) return text;
  const cut = text.slice(0, 157);
  const at = cut.lastIndexOf(" ");
  return `${(at > 120 ? cut.slice(0, at) : cut).replace(/[.,;:\s]+$/, "")}…`;
}

export const generateMetadata = withSafeMetadata(async function aboutMetadata() {
  const settings = await getServerStoreSettings();
  const seo = settings?.aboutPage?.seo || {};
  const title = String(seo.metaTitle || "").trim() || DEFAULT_ABOUT_META_TITLE;
  const description = clampMetaDescription(
    seo.metaDescription,
    DEFAULT_ABOUT_META_DESCRIPTION
  );

  return buildPageMetadata({
    title,
    description,
    path: "/about",
    absoluteTitle: true,
  });
});

export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const settings = await getServerStoreSettings();
  const googleReviewUrl = String(
    settings?.general?.googleReviewUrl || settings?.googleReviewUrl || ""
  ).trim();
  return (
    <>
    <PageJsonLd type="AboutPage" path="/about" name="About CrazzyCars.pk" />
    <AboutPageView
      aboutPage={{
        ...(settings?.aboutPage || {}),
        googleReviewUrl,
      }}
    />
    {settings?.seo?.insightsPublished === true ? (
      <p className="store-container py-6 text-sm text-zinc-600">
        See what Pakistani car owners ordered in 2026 in our{" "}
        <Link href="/insights/car-accessories-pakistan-2026" className="underline">car accessories data report</Link>.
      </p>
    ) : null}
    </>
  );
}
