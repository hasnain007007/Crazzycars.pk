"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { tryOnPartFor } from "@/lib/tryOn/parts";
import { TRY_ON_PUBLIC } from "@/lib/tryOn/public.mjs";

// The viewer (and its pictures) loads only after the shopper taps the button,
// so product pages pay nothing for it on first load.
const OnCarPreviewDialog = dynamic(() => import("./OnCarPreviewDialog"), { ssr: false });

/** "See it on your car" button for products that have on-car pictures. */
export function OnCarPreviewButton({ previews, productName }) {
  const [open, setOpen] = useState(false);
  const list = Array.isArray(previews) ? previews : [];
  if (!list.length) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 w-full flex-1 items-center justify-center gap-2 rounded-[var(--radius-btn)] border border-[#C41E1E] bg-white px-4 py-2.5 text-sm font-semibold text-[#C41E1E] transition hover:bg-[#fff5f5]"
      >
        <span aria-hidden>🚗</span>
        See it on your car
        <span className="font-normal text-[#6b7280]">
          · {list.length} {list.length === 1 ? "car" : "cars"}
        </span>
      </button>
      {open ? (
        <OnCarPreviewDialog previews={list} productName={productName} onClose={() => setOpen(false)} />
      ) : null}
    </>
  );
}

/** "Try it on your car": opens /try-on with this part already on the car it is made for. */
export function TryOnButton({ product, carSlug = "" }) {
  if (!TRY_ON_PUBLIC || !tryOnPartFor(product) || !product?.slug) return null;
  const q = new URLSearchParams({ ...(carSlug ? { car: carSlug } : {}), part: product.slug });
  return (
    <Link
      href={`/try-on?${q}`}
      prefetch={false}
      rel="nofollow"
      className="inline-flex min-h-12 w-full flex-1 items-center justify-center gap-2 rounded-[var(--radius-btn)] border border-[#111827] bg-white px-4 py-2.5 text-[15px] font-semibold text-[#111827] transition hover:bg-[#f3f4f6]"
    >
      <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M3 15v-2.2a2 2 0 0 1 1.5-1.9L7 10.2 9 6.8A2 2 0 0 1 10.7 6h4.1a2 2 0 0 1 1.6.8L19 10.3l1 .3a2 2 0 0 1 1.4 1.9V15a1 1 0 0 1-1 1H19M9.5 16h5M3.9 16H5" />
        <circle cx="7.2" cy="16.2" r="2" />
        <circle cx="16.8" cy="16.2" r="2" />
      </svg>
      Try it on your car
    </Link>
  );
}
