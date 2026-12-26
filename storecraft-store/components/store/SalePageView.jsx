"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import PremiumProductCard from "@/components/home/PremiumProductCard";
import {
  getSaleTab,
  resolveSaleTabId,
  saleApiQueryForTab,
  SALE_DEFAULT_TAB,
  SALE_SSR_LIMIT,
  SALE_TABS,
} from "@/lib/saleTabs";

function SkeletonGrid() {
  return (
    <div className="product-grid grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-3 lg:grid-cols-4 xl:grid-cols-5">
      {Array.from({ length: 8 }).map((_, i) => (
        <div
          key={i}
          className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm"
        >
          <div className="aspect-[4/3] animate-pulse bg-gray-200" />
          <div className="space-y-3 p-4">
            <div className="h-3 w-1/3 animate-pulse rounded bg-gray-200" />
            <div className="h-4 w-3/4 animate-pulse rounded bg-gray-200" />
            <div className="h-5 w-1/2 animate-pulse rounded bg-gray-200" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function SalePageView({
  initialTab = SALE_DEFAULT_TAB,
  initialProducts = [],
}) {
  const params = useSearchParams();
  const filterParam = resolveSaleTabId(params.get("filter") || initialTab);
  const urlTab = SALE_TABS.some((t) => t.id === filterParam)
    ? filterParam
    : resolveSaleTabId(initialTab);

  const ssrTab = resolveSaleTabId(initialTab);
  const hasSsrForTab = Array.isArray(initialProducts) && urlTab === ssrTab;

  const [active, setActive] = useState(urlTab);
  const [products, setProducts] = useState(() => (hasSsrForTab ? initialProducts : []));
  const [loading, setLoading] = useState(!hasSsrForTab);
  // The page arrives with this tab's deals already in it, so the first fetch is
  // skipped. A ref (not state) so clearing it does not re-run the effect below:
  // with state, the effect ran again at once, fetched the same tab and swapped
  // every card for the same products in another order, so all 32 photos
  // downloaded a second time.
  const skipFirstFetch = useRef(hasSsrForTab);
  // The tab the page arrived with. Kept from the first render: a tab click
  // changes the address, the server sends a new initialTab, and that must not
  // count as a reason to fetch the same tab a second time.
  const arrivedTab = useRef(ssrTab).current;

  useEffect(() => {
    setActive(urlTab);
  }, [urlTab]);

  const load = useCallback(async (tabId) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/products?${saleApiQueryForTab(tabId, { limit: SALE_SSR_LIMIT })}`
      );
      const json = await res.json();
      setProducts(json.success ? json.products || [] : []);
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (skipFirstFetch.current && active === arrivedTab) {
      skipFirstFetch.current = false;
      return;
    }
    skipFirstFetch.current = false;
    void load(active);
  }, [active, load, arrivedTab]);

  function handleTab(id) {
    const next = resolveSaleTabId(id);
    skipFirstFetch.current = false;
    setActive(next);
    // Update the address only. router.replace asked the server to build the
    // whole Sale page again on every tab click; the list is fetched here.
    window.history.replaceState(null, "", `/sale?filter=${next}`);
  }

  const activeTab = getSaleTab(active);

  return (
    <main className="min-h-screen bg-white">
      <section className="py-6 md:py-20">
        <div className="mx-auto max-w-7xl px-4 md:px-8">
          <div className="mb-10 -mx-4 flex gap-3 overflow-x-auto px-4 pb-2 scrollbar-hidden md:mx-0 md:flex-wrap md:px-0">
            {SALE_TABS.map((tab) => {
              const isActive = active === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleTab(tab.id)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-[10px] font-bold tracking-[0.12em] uppercase transition-all duration-300 md:px-5 md:py-2.5 md:text-xs md:tracking-[0.15em] ${
                    isActive
                      ? "bg-[#DC2626] text-white shadow-lg shadow-red-200"
                      : "border border-gray-200 bg-white text-gray-700 hover:border-[#DC2626] hover:text-[#DC2626]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-lg font-bold text-gray-900 md:text-3xl">
              {activeTab.label}
            </h2>
            <p className="text-sm text-gray-500">
              {loading
                ? "Loading deals…"
                : `${products.length} ${products.length === 1 ? "product" : "products"} found`}
            </p>
          </div>

          {loading ? (
            <SkeletonGrid />
          ) : products.length === 0 ? (
            <div className="rounded-2xl border border-gray-100 bg-gray-50 p-6 text-center md:p-12">
              <p className="text-base font-semibold text-gray-900">
                No products in this category yet
              </p>
              <p className="mt-2 text-sm text-gray-500">
                Check back soon — new deals are added all the time.
              </p>
              <Link
                href="/shop"
                className="btn-outline-dark mt-6 inline-flex items-center gap-2"
              >
                BROWSE ALL PRODUCTS
              </Link>
            </div>
          ) : (
            <div className="product-grid grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-3 lg:grid-cols-4 xl:grid-cols-5">
              {products.map((p) => (
                <PremiumProductCard key={p.id || p.slug} product={p} />
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
