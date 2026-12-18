import Link from "next/link";
import { listingHasFacets, listingToUrlState, shopListingTitle } from "@/lib/listingQuery";
import { storePolicyWhatsApp, whatsappWaMeDigits } from "@/lib/freeDelivery";
import { getProductCardPrices } from "@/lib/productCardShape";
import { ProductListingSection } from "@/components/store/ProductListingSection";
import { ShopFiltersClient } from "@/components/store/ShopFiltersClient";

/** What the shopper sees when the search did not find exactly what they typed. */
function SearchNotice({ q, searchMatch, correctedQuery }) {
  if (!q || (!correctedQuery && searchMatch !== "related")) return null;
  const related = searchMatch === "related";
  return (
    <div
      role="status"
      className="mb-3 rounded-lg border border-[#E5E7EB] bg-white px-4 py-3 text-sm leading-relaxed text-[#374151]"
    >
      {correctedQuery ? (
        <p className="m-0">
          Showing results for <strong className="text-[#111111]">“{correctedQuery}”</strong>.
        </p>
      ) : null}
      {related ? (
        <p className="m-0">
          No exact match for “{correctedQuery || q}”. These are the closest parts we have.{" "}
          <a
            href={askOnWhatsAppHref(q)}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#047857] underline underline-offset-2"
          >
            Ask us on WhatsApp
          </a>
        </p>
      ) : null}
    </div>
  );
}

/** Nothing found: say so, and give two ways forward. */
function NoSearchResults({ q }) {
  return (
    <section aria-label="Products" className="px-2 py-8 text-center">
      <h2 className="text-lg font-semibold text-[#111111]">We don’t have “{q}” on the website right now</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#555555]">
        Send us a message with your car model. If we can arrange it, we will tell you the price.
      </p>
      <div className="mx-auto mt-5 flex max-w-xs flex-col gap-2.5">
        <a
          href={askOnWhatsAppHref(q)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-12 items-center justify-center rounded-lg bg-[#111111] px-5 text-sm font-semibold text-white"
        >
          Ask on WhatsApp
        </a>
        <Link
          href="/categories"
          className="flex min-h-12 items-center justify-center rounded-lg border border-[#D1D5DB] bg-white px-5 text-sm font-semibold text-[#111111]"
        >
          Browse all categories
        </Link>
      </div>
    </section>
  );
}

function askOnWhatsAppHref(q) {
  const text = `Hi CrazzyCars, I am looking for "${q}". Do you have it?`;
  return `https://wa.me/${whatsappWaMeDigits(storePolicyWhatsApp())}?text=${encodeURIComponent(text)}`;
}

/**
 * Shared /shop listing chrome: SSR H1 + breadcrumb, client filters, server grid.
 */
export function ShopListingLayout({
  pathname = "/shop",
  listing,
  products = [],
  total = 0,
  totalPages = 1,
  intro = "",
  searchMatch = "",
  correctedQuery = "",
}) {
  const urlState = listingToUrlState(listing);
  const title = shopListingTitle(listing);
  const highest = products.reduce((max, p) => {
    const { sale, regular } = getProductCardPrices(p);
    return Math.max(max, sale || 0, regular || 0);
  }, 0);
  const otherFilters = Boolean(
    listing.category || listing.sale || listing.deals || listing.make || listing.model || listing.year ||
      listing.brand || listing.minPrice || listing.maxPrice || listing.inStock || listing.outOfStock
  );
  const nothingFound = Boolean(listing.q) && total === 0 && !otherFilters;
  const catalogEmpty =
    total === 0 &&
    !listingHasFacets(listing) &&
    !listing.q &&
    products.length === 0;

  return (
    <div className="shop-listing">
      <div className="shop-listing-banner border-b border-[rgba(0,0,0,0.08)] bg-[#F5F5F5] py-2.5 md:py-4">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4">
          <div className="min-w-0">
            <h1
              className="font-heading text-lg font-bold uppercase tracking-[0.04em] md:text-2xl md:tracking-[0.05em]"
              style={{ color: "#111111" }}
            >
              {title}
            </h1>
            {title !== "Products" ? (
              <p className="mt-1 font-heading text-sm font-semibold uppercase tracking-[0.04em] text-[#555555] md:text-base">
                Products
              </p>
            ) : null}
          </div>
          <nav className="shrink-0 text-xs text-[#555555] md:text-sm" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-[#111111]">
              Home
            </Link>
            <span> / </span>
            <span>Shop</span>
          </nav>
        </div>
      </div>

      {intro ? (
        <p className="shop-listing-intro mx-auto max-w-7xl px-4 pt-3 text-[13px] leading-relaxed text-[#333333] md:pt-6 md:text-[15px]">{intro}</p>
      ) : null}

      {catalogEmpty ? (
        <div className="mx-auto max-w-7xl px-4 py-8 text-center md:py-16">
          <h2 className="font-heading text-xl font-bold text-[#111111]">Products coming soon</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#555555]">
            We&apos;re stocking the shelves with car accessories for Pakistan. Check back shortly.
          </p>
          <Link
            href="/"
            className="mt-6 inline-block rounded bg-[#C41E1E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#a01818]"
          >
            Back to home
          </Link>
        </div>
      ) : nothingFound ? (
        <NoSearchResults q={listing.q} />
      ) : (
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 md:flex-row md:gap-6 md:py-8">
          <ShopFiltersClient pathname={pathname} urlState={urlState} highest={highest} />
          <div className="min-w-0 flex-1">
            <SearchNotice q={listing.q} searchMatch={searchMatch} correctedQuery={correctedQuery} />
            <ProductListingSection
              layout="embedded"
              pathname={pathname}
              listing={listing}
              urlState={urlState}
              products={products}
              total={total}
              totalPages={totalPages}
              title={title}
              titleAs="p"
              categoryName="car accessories"
              emptyMessage={
                listing.q
                  ? `No products match “${listing.q}” with these filters. Reset the filters to see more.`
                  : "No products match current filters."
              }
            >
              <div className="mt-6">
                <Link
                  href={pathname}
                  className="text-sm text-[#D72323] underline underline-offset-2 hover:text-[#a01818]"
                >
                  Reset filters
                </Link>
              </div>
            </ProductListingSection>
          </div>
        </div>
      )}
    </div>
  );
}
