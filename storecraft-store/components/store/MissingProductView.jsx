import Link from "next/link";
import { categoryHref } from "@/lib/categories";
import { FAST_404_CATEGORIES } from "@/lib/missingProductHelpers";
import { ServerProductCard } from "@/components/store/ServerProductCard";
import { LostRoadExperience } from "@/components/store/LostRoadExperience";

function whatsappUrl(message) {
  const digits = String(
    process.env.NEXT_PUBLIC_WHATSAPP ||
      process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ||
      "923284010007"
  ).replace(/\D/g, "");
  const text = encodeURIComponent(
    message ||
      "Hi CrazzyCars.pk — I need help finding a product. Can you assist?"
  );
  return `https://wa.me/${digits}?text=${text}`;
}

/**
 * Shared empty/discontinued landing — cinematic 3D road stage + recovery CTAs.
 * Copy avoids Soft-404 trigger phrases ("404", "not found", "does not exist")
 * because Next.js embeds this tree in every page's RSC flight payload.
 * `kind`: "missing" | "unavailable"
 */
export function MissingProductView({
  kind = "missing",
  heading,
  productName,
  suggestions = [],
  categories = FAST_404_CATEGORIES,
}) {
  const unavailable = kind === "unavailable";
  const title =
    heading ||
    (unavailable ? "This product is no longer in our catalog." : "Wrong turn. Right parts ahead.");
  const blurb = unavailable
    ? suggestions.length
      ? `${productName || "This item"} is out of the live catalog. Here are current products that match this vehicle.`
      : `${productName || "This item"} is out of the live catalog. Search below or browse a category — we will not guess a random replacement.`
    : suggestions.length
      ? "Try one of these close matches, or search the shop for exactly what you need."
      : "This road is empty — search accessories by name, or jump into a popular category.";

  const wa = unavailable
    ? whatsappUrl(
        `Hi CrazzyCars.pk — I landed on a discontinued product${
          productName ? ` (${productName})` : ""
        }. Can you suggest a replacement?`
      )
    : whatsappUrl();

  return (
    <section className="lrx-page">
      <div className="lrx-hero">
        <LostRoadExperience />
        <div className="lrx-hero__copy">
          <p className="lrx-eyebrow ccs-page__eyebrow">
            {unavailable ? "Unavailable" : "CrazzyCars.pk"}
          </p>
          <h1 className="lrx-title ccs-page__title">{title}</h1>
          <p className="lrx-blurb ccs-page__blurb">{blurb}</p>
          <form action="/shop" method="get" className="lrx-search ccs-page__search">
            <input
              type="search"
              name="q"
              placeholder="Search body kits, LEDs, mats…"
              aria-label="Search accessories"
            />
            <button type="submit">Search</button>
          </form>
          <div className="lrx-cta-row">
            <Link href="/shop" className="lrx-btn lrx-btn--primary">
              Browse the shop
            </Link>
            <Link href="/sale" className="lrx-btn lrx-btn--ghost">
              View deals
            </Link>
            <a
              href={wa}
              target="_blank"
              rel="noopener noreferrer"
              className="lrx-btn lrx-btn--wa"
            >
              WhatsApp help
            </a>
          </div>
        </div>
      </div>

      <div className="lrx-panel">
        {suggestions.length > 0 ? (
          <div className="lrx-block">
            <h2>
              {unavailable ? "You might like these instead" : "You might be looking for"}
            </h2>
            <ul className="lrx-suggest-grid">
              {suggestions.map((p) => (
                <li key={p.id || p.slug}>
                  <ServerProductCard product={p} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {categories.length > 0 ? (
          <div className="lrx-block">
            <h2>Popular categories</h2>
            <ul className="lrx-cat-grid">
              {categories.map((cat) => (
                <li key={cat.slug}>
                  <Link href={categoryHref(cat.slug)}>{cat.name}</Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}
