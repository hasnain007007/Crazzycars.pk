"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { readViewed, rememberViewed } from "@/lib/recentItems";

/** "Recently viewed" on a product page: one swipeable row. Nothing is shown on a first visit. */
export default function RecentlyViewed({ slug, name, image }) {
  const [items, setItems] = useState([]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setItems(readViewed().filter((p) => p.slug !== slug).slice(0, 10));
      rememberViewed({ slug, name, image });
    }, 0);
    return () => window.clearTimeout(id);
  }, [slug, name, image]);

  if (!items.length) return null;
  return (
    <section className="rv mx-auto mt-8 max-w-7xl px-4" aria-label="Recently viewed">
      <h2 className="mb-3 text-center text-xl font-bold md:text-2xl">Recently viewed</h2>
      <ul className="rv__row">
        {items.map((p) => (
          <li key={p.slug}>
            <Link href={`/${p.slug}`} prefetch={false}>
              {p.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.image} alt="" width={132} height={132} loading="lazy" decoding="async" />
              ) : (
                <span className="rv__blank" />
              )}
              <span className="rv__name">{p.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
