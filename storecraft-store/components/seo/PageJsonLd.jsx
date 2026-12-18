import { safeJsonLd } from "@/lib/safeJsonLd";
import { breadcrumbJsonLd, webPageJsonLd } from "@/lib/seo/jsonld";

/**
 * Info-page structured data (SEO plan 2.5): one WebPage-type node that points at the
 * store (#org), plus a Home > Page breadcrumb unless the page already emits its own.
 * Server component — renders only <script type="application/ld+json"> tags.
 */
export function PageJsonLd({ type = "WebPage", path, name, description, breadcrumb = true, extra = [] }) {
  const page = webPageJsonLd({ type, path, name, description });
  const crumbs = breadcrumb
    ? breadcrumbJsonLd([
        { name: "Home", url: "/" },
        { name, url: path },
      ])
    : null;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(page) }} />
      {crumbs ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(crumbs) }} />
      ) : null}
      {extra.filter(Boolean).map((ld, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(ld) }} />
      ))}
    </>
  );
}
