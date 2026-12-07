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
    <section className="ccs-page mx-auto flex min-h-[55vh] max-w-5xl flex-col items-center px-4 py-10 text-center md:px-6 md:py-16">
      <CarStageScene
        size="lg"
        caption={
          unavailable
            ? "This lane is closed — pick another fitment"
            : "Wrong turn? We’ll get you back on the road"
        }
      />
      <p className="ccs-page__eyebrow mt-1 text-sm font-semibold uppercase tracking-widest text-red-700">
        {unavailable ? "Unavailable" : "Quick help"}
      </p>
      <h1 className="ccs-page__title mt-2 max-w-3xl text-2xl font-bold md:mt-3 md:text-4xl">{title}</h1>
      <p className="ccs-page__blurb mt-4 max-w-2xl text-gray-600">{blurb}</p>

      <form action="/shop" method="get" className="ccs-page__search mt-8 flex w-full max-w-md gap-2">
        <input
          type="search"
          name="q"
          placeholder="Search accessories"
          className="min-w-0 flex-1 rounded-xl border border-zinc-300 px-3 py-2.5 text-left shadow-sm transition focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-100"
          aria-label="Search accessories"
        />
        <button
          type="submit"
          className="ccs-page__btn rounded-xl bg-red-700 px-4 py-2.5 font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-red-800"
        >
          Search
        </button>
      </form>

      {suggestions.length > 0 ? (
        <div className="mt-10 w-full text-left" data-reveal>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">
            {unavailable ? "You might like these instead" : "You might be looking for"}
          </h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {suggestions.map((p) => (
              <li key={p.id || p.slug}>
                <ServerProductCard product={p} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {categories.length > 0 ? (
        <div className="mt-10 w-full max-w-lg text-left" data-reveal>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">
            Popular categories
          </h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {categories.map((cat) => (
              <li key={cat.slug}>
                <Link
                  href={categoryHref(cat.slug)}
                  className="ccs-page__chip block rounded-xl border border-zinc-200 px-3 py-2.5 text-sm font-medium text-zinc-800 transition hover:-translate-y-0.5 hover:border-red-700 hover:text-red-700 hover:shadow-sm"
                >
                  {cat.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
        <Link href="/shop" className="text-sm font-semibold text-red-700 underline underline-offset-4">
          Browse the shop
        </Link>
        <Link href="/sale" className="text-sm font-semibold text-red-700 underline underline-offset-4">
          View current deals
        </Link>
        <a
          href={wa}
          target="_blank"
          rel="noopener noreferrer"
          className="ccs-page__btn inline-flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5"
        >
          Chat on WhatsApp
        </a>
      </div>
    </section>
  );
}
