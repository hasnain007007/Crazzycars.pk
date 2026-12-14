/**
 * Vehicle hub: links to Batman front / side skirts / rear for this car (T1+T2).
 */
import Link from "next/link";
import { displayProductName } from "@/lib/displayProductName";

export function VehicleSplitterLinks({ items = [] }) {
  if (!items?.length) return null;
  return (
    <section
      className="store-container"
      aria-label="Splitters and skirts for this car"
      style={{ padding: "16px 16px 0" }}
    >
      <h2 style={{ fontSize: 18, fontWeight: 700, margin: "0 0 10px", color: "#111" }}>
        Splitters and skirts for this car
      </h2>
      <ul
        style={{
          display: "grid",
          gap: 8,
          gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
          margin: 0,
          padding: 0,
          listStyle: "none",
        }}
      >
        {items.map((p) => (
          <li key={p.slug}>
            <Link href={`/${p.slug}`} style={{ color: "#C41E1E", fontSize: 14, fontWeight: 600 }}>
              {displayProductName(p.name) || p.slug}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
