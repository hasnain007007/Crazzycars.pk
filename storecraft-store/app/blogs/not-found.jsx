import Link from "next/link";

export default function BlogNotFound() {
  return (
    <div
      style={{
        textAlign: "center",
        padding: "100px 24px",
        maxWidth: 500,
        margin: "0 auto",
      }}
    >
      <p
        style={{
          margin: "0 0 12px",
          fontSize: 13,
          fontWeight: 700,
          letterSpacing: "0.12em",
          textTransform: "uppercase",
          color: "#C41E1E",
        }}
      >
        Blog
      </p>
      <h1
        style={{
          fontSize: 28,
          fontWeight: 700,
          color: "#111111",
          marginBottom: 12,
        }}
      >
        Post not found
      </h1>
      <p
        style={{
          color: "#555555",
          marginBottom: 28,
          lineHeight: 1.6,
        }}
      >
        That article does not exist or may have been removed. Browse the latest guides instead.
      </p>
      <Link
        href="/blogs"
        style={{
          display: "inline-block",
          background: "#C41E1E",
          color: "#FFFFFF",
          padding: "12px 28px",
          borderRadius: 8,
          textDecoration: "none",
          fontWeight: 600,
          fontSize: 15,
        }}
      >
        ← Back to Blog
      </Link>
    </div>
  );
}
