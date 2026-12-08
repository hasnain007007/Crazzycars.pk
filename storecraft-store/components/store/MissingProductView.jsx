import Link from "next/link";
import { categoryHref } from "@/lib/categories";
import { FAST_404_CATEGORIES } from "@/lib/missingProductHelpers";
import { ServerProductCard } from "@/components/store/ServerProductCard";
import { CarStageScene } from "@/components/store/CarStageScene";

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
 * Shared empty/discontinued landing — no extra Mongo on the generic miss path.
 * Copy avoids Soft-404 trigger phrases ("404", "not found", "does not exist")
 * because Next.js embeds this tree in every page's RSC flight payload.
 * `kind`: "missing" | "unavailable"
 *
 * Note: WebGL/three was removed from this route after it tripped app/error.jsx
 * on client hydration. CSS car stage stays (GPU-friendly, no route crash).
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
    (unavailable ? "This product is no longer in our catalog." : "Let's find the right accessory.");
  const blurb = unavailable
    ? suggestions.length
      ? `${productName || "This item"} is out of the live catalog. Here are current products that match this vehicle.`
      : `${productName || "This item"} is out of the live catalog. Search below or browse a category — we will not guess a random replacement.`
    : suggestions.length
      ? "Try one of these close matches, or search the shop for exactly what you need."
      : "Search for the product or category you need, or browse popular sections below.";

  const wa = unavailable
    ? whatsappUrl(
        `Hi CrazzyCars.pk — I landed on a discontinued product${
          productName ? ` (${productName})` : ""
        }. Can you suggest a replacement?`
      )
    : whatsappUrl();

  return (
    <div className="lrx">
      <div className="lrx__stage lrx__stage--css">
        <div className="lrx__fallback lrx__fallback--solo">
          <CarStageScene
            size="lg"
            caption={
              unavailable
                ? "This lane is closed — pick another fitment"
                : "Wrong turn? We’ll get you back on the road"
            }
          />
        </div>
        <div className="lrx__vignette" aria-hidden="true" />
      </div>

      <div className="lrx__panel">
        <p className="lrx__eyebrow">{unavailable ? "Unavailable" : "Quick help"}</p>
        <h1 className="lrx__title">{title}</h1>
        <p className="lrx__blurb">{blurb}</p>

        <div className="lrx__body">
          <form action="/shop" method="get" className="lrx__search">
            <input
              type="search"
              name="q"
              placeholder="Search accessories"
              aria-label="Search accessories"
            />
            <button type="submit">Search</button>
          </form>

          {suggestions.length > 0 ? (
            <div className="lrx__block" data-reveal>
              <h2>{unavailable ? "You might like these instead" : "You might be looking for"}</h2>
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
            <div className="lrx__block lrx__block--cats" data-reveal>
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

          <div className="lrx__links">
            <Link href="/shop">Browse the shop</Link>
            <Link href="/sale">View current deals</Link>
            <a href={wa} target="_blank" rel="noopener noreferrer" className="lrx__wa">
              Chat on WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
