import { listingPageHref, listingToUrlState } from "@/lib/listingQuery";
import { cardImageUrl } from "@/lib/cloudinaryImage";
import { getProductCardImage, normalizeProductForCard } from "@/lib/productCardShape";
import { ListingToolbarClient } from "@/components/store/ListingToolbarClient";
import { ServerListingPagination } from "@/components/store/ServerListingPagination";
import { ServerProductGrid, MAX_PRIORITY_CARDS } from "@/components/store/ServerProductGrid";

/**
 * Shared listing body: client toolbar + server grid + crawlable pagination.
 */
export function ProductListingSection({
  pathname,
  listing,
  urlState: urlStateProp,
  products = [],
  total = 0,
  totalPages = 1,
  title,
  categoryName,
  showTitle = true,
  titleAs,
  emptyMessage,
  layout = "page",
  /** First N cards eager. -400.webp thumbs are ~15–30KB; prefer paint over lazy gaps. */
  priorityCount = 12,
  children,
}) {
  const urlState = urlStateProp || listingToUrlState(listing);
  const wrapClass =
    layout === "embedded" ? "min-w-0" : "store-container py-4 md:py-8";
  const prevHref = listing.page > 1 ? listingPageHref(pathname, urlState, listing.page - 1) : null;
  const nextHref =
    listing.page < totalPages ? listingPageHref(pathname, urlState, listing.page + 1) : null;
  const rows = Array.isArray(products) ? products : [];
  // Only the first row loads first. The rest are lazy: the browser still fetches
  // them well before they scroll into view, without slowing the first paint.
  const nPriority = Math.min(MAX_PRIORITY_CARDS, Math.max(0, Number(priorityCount) || 0));
  const preloadHrefs = rows
    .slice(0, nPriority)
    .map((p) => {
      const card = normalizeProductForCard(p);
      const raw = card ? getProductCardImage(card) : "";
      return cardImageUrl(raw, 400) || raw || "";
    })
    .filter(Boolean);

  return (
    <div className={wrapClass}>
      {prevHref ? <link rel="prev" href={prevHref} /> : null}
      {nextHref ? <link rel="next" href={nextHref} /> : null}
      {preloadHrefs.map((href) => (
        <link key={href} rel="preload" as="image" href={href} fetchPriority="high" />
      ))}
      <ListingToolbarClient
        pathname={pathname}
        urlState={urlState}
        title={title}
        total={total}
        page={listing.page}
        pageSize={listing.pageSize}
        sort={listing.sort}
        view={listing.view}
        showTitle={showTitle}
        titleAs={titleAs}
      />
      <ServerProductGrid
        products={products}
        categoryName={categoryName || title}
        view={listing.view}
        emptyMessage={emptyMessage}
        priorityCount={nPriority}
      />
      <ServerListingPagination
        pathname={pathname}
        urlState={urlState}
        page={listing.page}
        totalPages={totalPages}
      />
      {children}
    </div>
  );
}
