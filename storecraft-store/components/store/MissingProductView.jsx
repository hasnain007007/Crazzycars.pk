import Link from "next/link";
import { categoryHref } from "@/lib/categories";
import { FAST_404_CATEGORIES } from "@/lib/missingProductHelpers";
import { ServerProductCard } from "@/components/store/ServerProductCard";
import { EmptyArt } from "@/components/store/EmptyArt";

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
 * Mature catalog recovery page for missing / discontinued product URLs.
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
    (unavailable
      ? "This product is no longer in our catalog"
      : "We could not open that page");
  const blurb = unavailable
    ? suggestions.length
      ? `${productName || "This item"} is out of the live catalog. Below are current products that match this vehicle — or search for the exact part you need.`
      : `${productName || "This item"} is out of the live catalog. Search below or browse a category. We will not guess a random replacement.`
    : suggestions.length
      ? "Try one of these close matches, or search the shop for the accessory you need."
      : "That link may be outdated or mistyped. Search our catalog, pick a category, or message us on WhatsApp for fitment help.";

  const wa = unavailable
    ? whatsappUrl(
        `Hi CrazzyCars.pk — I landed on a discontinued product${
          productName ? ` (${productName})` : ""
        }. Can you suggest a replacement?`
      )
    : whatsappUrl();

  return (
    <section className="miss">
      <div className="miss__hero">
        <div className="miss__copy">
          <p className="miss__eyebrow">{unavailable ? "Catalog update" : "CrazzyCars.pk"}</p>
          <h1 className="miss__title">{title}</h1>
          <p className="miss__blurb">{blurb}</p>

          <form action="/shop" method="get" className="miss__search" role="search">
            <input
              id="miss-q"
              type="search"
              name="q"
              placeholder="Search body kits, LEDs, mats…"
              aria-label="Search accessories"
              autoComplete="off"
            />
            <button type="submit">Search catalog</button>
          </form>

          <div className="miss__actions">
            <Link href="/shop" className="miss__btn miss__btn--primary">
              Browse the shop
            </Link>
            <Link href="/sale" className="miss__btn miss__btn--ghost">
              View deals
            </Link>
            <a
              href={wa}
              target="_blank"
              rel="noopener noreferrer"
              className="miss__btn miss__btn--wa"
            >
              WhatsApp help
            </a>
          </div>

          <ul className="miss__trust" aria-label="Why shop with us">
            <li>Cash on Delivery</li>
            <li>Fitment by car model</li>
            <li>Ships nationwide from Gujranwala</li>
          </ul>
        </div>

        <div className="miss__visual" aria-hidden="true">
          <EmptyArt variant="lost" size={200} />
        </div>
      </div>

      {suggestions.length > 0 ? (
        <div className="miss__section">
          <div className="miss__section-head">
            <h2>{unavailable ? "Similar products in stock" : "You might be looking for"}</h2>
            <p>Active listings from our catalog — priced and ready to order.</p>
          </div>
          <ul className="miss__suggest">
            {suggestions.map((p) => (
              <li key={p.id || p.slug}>
                <ServerProductCard product={p} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {categories.length > 0 ? (
        <div className="miss__section miss__section--cats">
          <div className="miss__section-head">
            <h2>Shop by category</h2>
            <p>Jump straight into a popular accessory category.</p>
          </div>
          <ul className="miss__cats">
            {categories.map((cat) => (
              <li key={cat.slug}>
                <Link href={categoryHref(cat.slug)}>{cat.name}</Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

export default MissingProductView;
