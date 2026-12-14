/**
 * SSR crawlable grid on Batman main (universal) PDPs — links every tier-1 per-car page.
 * Grouped by make for scanability.
 */
import Link from "next/link";
import { displayProductName } from "@/lib/displayProductName";

function makeFromItem(p) {
  const slug = String(p?.primaryCarSlug || p?.slug || "").toLowerCase();
  if (slug.startsWith("honda-")) return "Honda";
  if (slug.startsWith("toyota-")) return "Toyota";
  if (slug.startsWith("suzuki-")) return "Suzuki";
  if (slug.startsWith("kia-")) return "KIA";
  if (slug.startsWith("hyundai-")) return "Hyundai";
  if (slug.startsWith("changan-") || slug.startsWith("deepal-")) return "Changan";
  if (slug.startsWith("mg-")) return "MG";
  if (slug.startsWith("haval-")) return "Haval";
  if (slug.startsWith("nissan-")) return "Nissan";
  if (slug.startsWith("proton-")) return "Proton";
  const name = displayProductName(p?.name) || "";
  const first = name.split(/\s+/)[0];
  return first || "Other";
}

export function ChooseYourCarGrid({ items = [] }) {
  if (!items?.length) return null;

  const byMake = new Map();
  for (const p of items) {
    const make = makeFromItem(p);
    if (!byMake.has(make)) byMake.set(make, []);
    byMake.get(make).push(p);
  }
  const groups = [...byMake.entries()].sort(([a], [b]) => a.localeCompare(b));

  return (
    <section
      className="store-container"
      aria-label="Choose your car"
      style={{ padding: "8px 16px 28px" }}
    >
      <h2 style={{ fontSize: 18, fontWeight: 700, margin: "0 0 12px", color: "#111" }}>
        Choose your car
      </h2>
      <p style={{ margin: "0 0 14px", fontSize: 14, color: "#555", maxWidth: 640 }}>
        Open the listing for your make, model and years to see this style fitted and priced for
        Pakistan.
      </p>
      <div style={{ display: "grid", gap: 20 }}>
        {groups.map(([make, rows]) => (
          <div key={make}>
            <h3 style={{ fontSize: 14, fontWeight: 700, margin: "0 0 8px", color: "#374151" }}>
              {make}
            </h3>
            <ul
              style={{
                display: "grid",
                gap: 8,
                gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
                margin: 0,
                padding: 0,
                listStyle: "none",
              }}
            >
              {rows.map((p) => (
                <li key={p.slug}>
                  <Link
                    href={`/${p.slug}`}
                    style={{ color: "#C41E1E", fontSize: 14, fontWeight: 600 }}
                  >
                    {displayProductName(p.name) || p.slug}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
