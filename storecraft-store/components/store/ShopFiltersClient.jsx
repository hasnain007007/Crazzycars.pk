"use client";

import { useEffect, useId, useState } from "react";
import { useListingNav } from "@/components/store/useListingNav";
import { formatPrice } from "@/lib/currency";
import { CAR_MAKES } from "@/lib/carCatalog";
import { hrefFromUrlState } from "@/lib/listingQuery";

const SHOP_BRANDS = ["Honda", "Toyota", "Suzuki", "KIA", "Hyundai", "Changan", "MG"];

function Section({ title, children }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="border-b border-[rgba(0,0,0,0.1)] py-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between text-left text-sm font-semibold text-[#111111]"
      >
        {title} <span className="text-[#666666]">{open ? "▲" : "▼"}</span>
      </button>
      {open ? <div className="mt-3">{children}</div> : null}
    </div>
  );
}

function FilterFields({ urlState, highest, push }) {
  return (
    <>
      <Section title="Availability">
        <label className="mb-2 flex cursor-pointer items-center gap-2 text-sm text-[#333333]">
          <input name="inStock"
            type="checkbox"
            checked={urlState.inStock === "true"}
            onChange={(e) => push({ inStock: e.target.checked ? "true" : "" })}
            className="accent-[#D72323]"
          />{" "}
          In stock
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-[#333333]">
          <input name="outOfStock"
            type="checkbox"
            checked={urlState.outOfStock === "true"}
            onChange={(e) => push({ outOfStock: e.target.checked ? "true" : "" })}
            className="accent-[#D72323]"
          />{" "}
          Out of stock
        </label>
      </Section>
      <Section title="Price">
        {highest > 0 ? (
          <p className="text-xs text-[#555555]">
            The highest price on this page is <span className="price">{formatPrice(highest)}</span>
          </p>
        ) : null}
        <form
          className="mt-2 grid grid-cols-2 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            push({
              minPrice: String(fd.get("minPrice") || "").trim(),
              maxPrice: String(fd.get("maxPrice") || "").trim(),
            });
          }}
        >
          <input
            name="minPrice"
            inputMode="numeric"
            defaultValue={urlState.minPrice || ""}
            placeholder="From"
            className="min-h-[44px] rounded border border-[rgba(0,0,0,0.12)] bg-[#FFFFFF] px-2 py-1.5 text-sm text-[#111111] placeholder:text-[#777777]"
          />
          <input
            name="maxPrice"
            inputMode="numeric"
            defaultValue={urlState.maxPrice || ""}
            placeholder="To"
            className="min-h-[44px] rounded border border-[rgba(0,0,0,0.12)] bg-[#FFFFFF] px-2 py-1.5 text-sm text-[#111111] placeholder:text-[#777777]"
          />
          <button type="submit" className="col-span-2 min-h-[44px] text-left text-xs font-semibold text-[#C41E1E]">
            Apply price
          </button>
        </form>
      </Section>
      <Section title="Brand">
        <select name="brand"
          value={urlState.brand || ""}
          onChange={(e) => push({ brand: e.target.value })}
          className="w-full min-h-[44px] rounded border border-[rgba(0,0,0,0.12)] px-2 text-sm"
        >
          <option value="">All brands</option>
          {SHOP_BRANDS.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      </Section>
      <Section title="Car Make">
        <select name="make"
          value={urlState.make || ""}
          onChange={(e) => push({ make: e.target.value })}
          className="w-full min-h-[44px] rounded border border-[rgba(0,0,0,0.12)] px-2 text-sm"
        >
          <option value="">Any vehicle</option>
          {CAR_MAKES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </Section>
    </>
  );
}

function activeFilterCount(urlState = {}) {
  let n = 0;
  if (urlState.inStock === "true") n += 1;
  if (urlState.outOfStock === "true") n += 1;
  if (urlState.minPrice) n += 1;
  if (urlState.maxPrice) n += 1;
  if (urlState.brand) n += 1;
  if (urlState.make) n += 1;
  return n;
}

/**
 * Shop filter sidebar + mobile bottom sheet. Updates the URL; the server page re-renders the grid.
 * Does not call useSearchParams().
 */
export function ShopFiltersClient({ pathname = "/shop", urlState = {}, highest = 0 }) {
  const go = useListingNav();
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const active = activeFilterCount(urlState);

  function push(patch, { resetPage = true } = {}) {
    const next = { ...urlState, ...patch };
    Object.entries(patch).forEach(([key, val]) => {
      if (val == null || val === "" || val === false) delete next[key];
    });
    if (resetPage) delete next.page;
    go("push", hrefFromUrlState(pathname, next));
  }

  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    function onKey(e) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      {/* Mobile trigger — desktop keeps the sidebar */}
      <div className="mb-3 flex items-center justify-between gap-3 lg:hidden">
        <button
          type="button"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[rgba(0,0,0,0.14)] bg-white px-3 text-sm font-semibold text-[#111111]"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={open}
        >
          Filters
          {active > 0 ? (
            <span
              className="inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold text-white"
              style={{ background: "#C41E1E" }}
            >
              {active}
            </span>
          ) : null}
        </button>
        {active > 0 ? (
          <button
            type="button"
            className="min-h-[44px] text-sm font-semibold text-[#C41E1E]"
            onClick={() =>
              push({
                inStock: "",
                outOfStock: "",
                minPrice: "",
                maxPrice: "",
                brand: "",
                make: "",
              })
            }
          >
            Clear
          </button>
        ) : null}
      </div>

      <aside className="shop-filters-aside hidden w-64 shrink-0 rounded border border-[rgba(0,0,0,0.12)] bg-[#FFFFFF] p-4 lg:block">
        <h3 className="text-base font-bold text-[#111111]">Filter:</h3>
        <FilterFields urlState={urlState} highest={highest} push={push} />
      </aside>

      {open ? (
        <div className="filter-sheet fixed inset-0 z-[9400] lg:hidden" role="presentation">
          <button
            type="button"
            className="filter-sheet__shade absolute inset-0 bg-black/45"
            aria-label="Close filters"
            onClick={() => setOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="filter-sheet__panel absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-2xl bg-white px-4 pt-3 shadow-xl"
            style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom, 0px))" }}
          >
            <div className="filter-sheet__head mb-2 flex items-center justify-between gap-3">
              <h3 id={titleId} className="text-base font-bold text-[#111111]">
                Filters
              </h3>
              <button
                type="button"
                data-sheet-close
                className="min-h-[44px] min-w-[44px] text-sm font-semibold text-[#555555]"
                onClick={() => setOpen(false)}
              >
                Done
              </button>
            </div>
            <FilterFields
              urlState={urlState}
              highest={highest}
              push={(patch, opts) => {
                push(patch, opts);
              }}
            />
          </div>
        </div>
      ) : null}
    </>
  );
}
