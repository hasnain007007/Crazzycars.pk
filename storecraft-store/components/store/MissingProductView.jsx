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
 * Shared empty/discontinued landing — full immersive 3D road stage + glass recovery panel.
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
    <section className="lrx">
      <div className="lrx__stage">
        <LostRoadExperience />
      </div>

      <div className="lrx__panel">
        <p className="lrx__eyebrow">
          {unavailable ? "Unavailable" : "CrazzyCars.pk"}
        </p>
        <h1 className="lrx__title">{title}</h1>
        <p className="lrx__blurb">{blurb}</p>

        <div className="lrx__body">
          <form action="/shop" method="get" className="lrx__search">
            <input
              type="search"
              name="q"
              placeholder="Search body kits, LEDs, mats…"
              aria-label="Search accessories"
            />
            <button type="submit">Search</button>
          </form>

          <div className="lrx__links">
            <Link href="/shop" className="lrx__primary">
              Browse the shop
            </Link>
            <Link href="/sale">View deals</Link>
            <a href={wa} target="_blank" rel="noopener noreferrer" className="lrx__wa">
              WhatsApp help
            </a>
          </div>
        </div>

        {suggestions.length > 0 ? (
          <div className="lrx__block">
            <h2>
              {unavailable ? "You might like these instead" : "You might be looking for"}
            </h2>
            <ul className="lrx__grid">
              {suggestions.map((p) => (
                <li key={p.id || p.slug}>
                  <ServerProductCard product={p} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {categories.length > 0 ? (
          <div className="lrx__block lrx__block--cats">
            <h2>Popular categories</h2>
            <ul className="lrx__cats">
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

export default MissingProductView;
