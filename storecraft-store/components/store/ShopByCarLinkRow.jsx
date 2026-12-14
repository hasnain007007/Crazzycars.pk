/**
 * Crawlable "Shop by car" link row (plain <a>), used on the Splitters category.
 */
import Link from "next/link";

export function ShopByCarLinkRow({ cars = [], title = "Shop by car" }) {
  if (!cars?.length) return null;
  return (
    <section
      className="store-container"
      aria-label={title}
      style={{ padding: "12px 16px 4px" }}
    >
      <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 10px", color: "#111" }}>{title}</h2>
      <ul
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "8px 14px",
          margin: 0,
          padding: 0,
          listStyle: "none",
        }}
      >
        {cars.map((c) => (
          <li key={c.slug}>
            <Link
              href={`/cars/${c.slug}`}
              style={{ color: "#C41E1E", fontSize: 13, fontWeight: 600, textDecoration: "underline" }}
            >
              {c.label || c.displayName || c.slug}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
