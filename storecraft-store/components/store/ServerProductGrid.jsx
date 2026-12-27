import { Fragment } from "react";
import { LISTING_VIEWS } from "@/lib/productListing";
import { ServerProductCard } from "@/components/store/ServerProductCard";
import { EmptyArt } from "@/components/store/EmptyArt";

/** Cards whose photos load first: one row on desktop, two rows on a phone. */
export const MAX_PRIORITY_CARDS = 4;

/**
 * Server-rendered product grid for listing pages.
 * Must stay in the initial HTML for crawlers (no JS required).
 */
export function ServerProductGrid({
  products = [],
  categoryName,
  view = "grid",
  id = "server-product-listing",
  emptyMessage = "No products found.",
  /** How many leading cards get fetchPriority=high / eager (capped at the first row). */
  priorityCount = 4,
}) {
  const viewMeta = LISTING_VIEWS.find((v) => v.id === view) || LISTING_VIEWS[0];
  const rows = Array.isArray(products) ? products : [];
  const isRowView = view === "list" || view === "detail";
  // Only the first row is on screen at load. Every other card stays lazy, so on a
  // slow connection its photo does not compete with the page and its first photos.
  const n = Math.min(MAX_PRIORITY_CARDS, Math.max(0, Number(priorityCount) || 0));

  if (!rows.length) {
    return (
      <section id={id} aria-label="Products" className="py-12 text-center text-sm text-[#888888]">
        <EmptyArt variant="search" size={150} />
        <p className="mt-3">{emptyMessage}</p>
      </section>
    );
  }

  return (
    <section id={id} aria-label="Products">
      {isRowView ? (
        <div className="pl-rows">
          {rows.map((product, idx) => (
            <Fragment key={String(product?.id || product?._id || product?.slug || idx)}>
              {"\n"}
              <ServerProductCard
                product={product}
                categoryName={categoryName}
                priority={idx < n}
                variant={view}
              />
            </Fragment>
          ))}
        </div>
      ) : (
        <div className={`grid product-grid gap-2 md:gap-2.5 ${viewMeta.cols}`}>
          {rows.map((product, idx) => (
            <Fragment key={String(product?.id || product?._id || product?.slug || idx)}>
              {"\n"}
              <ServerProductCard
                product={product}
                categoryName={categoryName}
                priority={idx < n}
                variant="grid"
              />
            </Fragment>
          ))}
        </div>
      )}
    </section>
  );
}
