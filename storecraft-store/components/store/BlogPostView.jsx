"use client";

import { useState } from "react";
import { ComparisonTable, QuickAnswerBox, RelatedPageLinks } from "@/components/seo/ContentBlocks";
import Link from "next/link";
import { cardImageUrl } from "@/lib/cloudinaryImage";

function rowId(p) {
  if (!p || typeof p !== "object") return "";
  return p.id != null ? String(p.id) : p._id != null ? String(p._id) : "";
}

export default function BlogPostView({ initialPost, initialRecent = [] }) {
  const [post] = useState(initialPost);
  const [recentPosts] = useState(initialRecent);

  if (!post) {
    return (
      <div style={{ textAlign: "center", padding: 80 }}>
        <h2 style={{ color: "#111111", marginBottom: 16 }}>Blog not found</h2>
        <Link href="/blogs" style={{ color: "#D72323", fontWeight: 600 }}>
          Back to Blog
        </Link>
      </div>
    );
  }

  const formatDate = (date) => {
    // Fixed zone: server (UTC) and visitor (PKT) must print the same day, or React hydration fails.
    return new Date(date).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Karachi",
    });
  };

  return (
    <div style={{ background: "#FFFFFF", color: "#111111" }}>
      <div
        style={{
          borderBottom: "1px solid #ededed",
          padding: "34px 20px 24px",
        }}
      >
        <div style={{ maxWidth: 880, margin: "0 auto" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              marginBottom: 18,
              fontSize: 13,
              color: "#888888",
              flexWrap: "wrap",
            }}
          >
            <Link href="/" style={{ color: "#D72323", textDecoration: "none" }}>
              Home
            </Link>
            <span style={{ color: "#CCCCCC" }}>/</span>
            <Link href="/blogs" style={{ color: "#D72323", textDecoration: "none" }}>
              Blog
            </Link>
            <span style={{ color: "#CCCCCC" }}>/</span>
            <span
              style={{
                color: "#888888",
                maxWidth: 200,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {post.title}
            </span>
          </div>

          <h1
            style={{
              fontSize: "clamp(28px, 5vw, 42px)",
              fontWeight: 700,
              color: "#111111",
              margin: "0 0 14px",
              lineHeight: 1.2,
              letterSpacing: "0.01em",
            }}
          >
            {post.title}
          </h1>

          {post.excerpt ? (
            <p
              style={{
                fontSize: 16,
                color: "#666",
                lineHeight: 1.7,
                margin: "0 0 18px",
              }}
            >
              {post.excerpt}
            </p>
          ) : null}

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 20,
              marginBottom: 10,
              flexWrap: "wrap",
              fontSize: 13,
              color: "#666",
            }}
          >
            <span>
              {post.author?.url ? (
                <Link href={post.author.url} rel="author" style={{ color: "inherit", fontWeight: 600 }}>
                  {post.author.name}
                </Link>
              ) : (
                post.author?.name || `${process.env.NEXT_PUBLIC_STORE_NAME || 'CrazzyCars.pk'}`
              )}
            </span>
            <span>·</span>
            <span>{formatDate(post.publishedAt || post.createdAt)}</span>
            {(() => {
              // Visible "Updated" date (SEO plan 2.4) when the content changed on a later day.
              const pub = new Date(post.publishedAt || post.createdAt || 0);
              const mod = new Date(post.contentModifiedAt || 0);
              // Compare in the same fixed zone as formatDate so server and browser agree (hydration).
              if (!(mod > pub) || formatDate(mod) === formatDate(pub)) return null;
              return (
                <>
                  <span>·</span>
                  <span>Updated {formatDate(post.contentModifiedAt)}</span>
                </>
              );
            })()}
            <span>·</span>
            <span>{post.readTime || 3} min read</span>
            {post.categories?.[0] ? (
              <>
                <span>·</span>
                <span>{post.categories[0]}</span>
              </>
            ) : null}
          </div>
        </div>

        {post.featuredImage?.url ? (
          <div
            style={{
              maxWidth: 900,
              margin: "0 auto",
              borderRadius: 0,
              overflow: "hidden",
            }}
          >
            <img
              src={cardImageUrl(post.featuredImage.url, 1200) || post.featuredImage.url}
              alt={post.featuredImage.altText || post.title}
              // Fixed 900 × 480 box (object-fit: cover)
              width={900}
              height={480}
              style={{ width: "100%", height: 480, objectFit: "cover", display: "block" }}
            />
          </div>
        ) : null}
      </div>

      <div style={{ maxWidth: 820, margin: "0 auto", padding: "44px 20px", background: "#FFFFFF", color: "#222", fontSize: 18, lineHeight: 1.9 }}>
        {/* content is sanitized on the server (blogs/[slug]/page, storeBlogData) before SSR */}
        <QuickAnswerBox text={post.quickAnswer} />
        <div className="article-content" dangerouslySetInnerHTML={{ __html: String(post.content || "") }} />
        <ComparisonTable table={post.comparisonTable} />
        <RelatedPageLinks cars={post.relatedCars} categories={post.relatedCategories} title="Related cars and categories" />

        {Array.isArray(post.relatedProducts) && post.relatedProducts.length > 0 ? (
          <div
            style={{
              marginTop: 40,
              paddingTop: 28,
              borderTop: "1px solid #EDEDED",
            }}
          >
            <h2
              style={{
                fontSize: 22,
                fontWeight: 800,
                color: "#111111",
                margin: "0 0 18px",
              }}
            >
              Related products
            </h2>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
                gap: 16,
              }}
            >
              {post.relatedProducts
                .filter((p) => p && (p.slug || p.name))
                .map((p) => {
                  const href = p.slug ? `/${String(p.slug).replace(/^\//, "")}` : "/shop";
                  const img =
                    (Array.isArray(p.media?.images) &&
                      (p.media.images.find((i) => i?.isMain)?.url || p.media.images[0]?.url)) ||
                    "";
                  const sale = Number(p.pricing?.salePrice);
                  const regular = Number(p.pricing?.regularPrice);
                  const price =
                    Number.isFinite(sale) && sale > 0 && (!Number.isFinite(regular) || sale < regular)
                      ? sale
                      : Number.isFinite(regular) && regular > 0
                        ? regular
                        : null;
                  const key = rowId(p) || p.slug || p.name;
                  return (
                    <Link
                      key={key}
                      href={href}
                      style={{
                        textDecoration: "none",
                        color: "inherit",
                        border: "1px solid #E5E5E5",
                        display: "block",
                        background: "#fff",
                      }}
                    >
                      <div style={{ height: 140, background: "#F8F8F8" }}>
                        {img ? (
                          <img
                            src={img}
                            alt={p.name || "Product"}
                            width={400}
                            height={400}
                            loading="lazy"
                            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                          />
                        ) : null}
                      </div>
                      <div style={{ padding: "12px 14px" }}>
                        <p
                          style={{
                            fontSize: 14,
                            fontWeight: 700,
                            color: "#111",
                            margin: "0 0 6px",
                            lineHeight: 1.35,
                          }}
                        >
                          {p.name}
                        </p>
                        {price != null ? (
                          <p style={{ fontSize: 13, color: "#D72323", fontWeight: 700, margin: 0 }}>
                            Rs. {price.toLocaleString("en-PK")}
                          </p>
                        ) : null}
                      </div>
                    </Link>
                  );
                })}
            </div>
          </div>
        ) : null}

        {post.tags?.length > 0 ? (
          <div style={{ marginTop: 36, paddingTop: 22, borderTop: "1px solid #EDEDED", fontSize: 14, color: "#888" }}>
            <span style={{ fontWeight: 700, color: "#444" }}>Tags:</span>{" "}
            {post.tags.map((tag, idx) => (
              <span key={tag}>
                <span style={{ color: "#888" }}>{tag}</span>
                {idx < post.tags.length - 1 ? " | " : ""}
              </span>
            ))}
          </div>
        ) : null}

        {post.author?.name ? (
          <div
            style={{
              marginTop: 40,
              paddingTop: 24,
              borderTop: "1px solid #EDEDED",
            }}
          >
            <div>
              <p
                style={{
                  fontSize: 13,
                  color: "#666",
                  fontWeight: 600,
                  margin: "0 0 4px",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                Written by
              </p>
              <p className="cinzel" style={{ fontSize: 17, fontWeight: 700, color: "#111111", margin: "0 0 8px" }}>
                {post.author.url ? (
                  <Link href={post.author.url} rel="author" style={{ color: "inherit" }}>
                    {post.author.name}
                  </Link>
                ) : (
                  post.author.name
                )}
              </p>
              {post.author.bio ? (
                <p style={{ fontSize: 14, color: "#555555", lineHeight: 1.6, margin: 0 }}>{post.author.bio}</p>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      {recentPosts?.length > 0 ? (
        <div style={{ maxWidth: 1200, margin: "0 auto", padding: "40px 20px 60px", borderTop: "1px solid #efefef" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 }}>
            <h2 style={{ fontSize: 26, fontWeight: 800, color: "#111111", margin: 0 }}>More Blogs</h2>
            <Link href="/blogs" style={{ color: "#D72323", textDecoration: "none", fontSize: 14, fontWeight: 600 }}>
              View all
            </Link>
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
              gap: 24,
            }}
          >
            {recentPosts
              .filter((p) => rowId(p) !== rowId(post))
              .slice(0, 3)
              .map((p) => (
                <Link key={rowId(p) || p.slug} href={`/blogs/${p.slug}`} style={{ textDecoration: "none" }}>
                  <div
                    style={{
                      background: "#FFFFFF",
                      borderRadius: 0,
                      overflow: "hidden",
                      border: "1px solid #E5E5E5",
                      cursor: "pointer",
                      transition: "transform 0.2s",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = "translateY(-3px)";
                      e.currentTarget.style.borderColor = "#111111";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = "translateY(0)";
                      e.currentTarget.style.borderColor = "#E5E5E5";
                    }}
                  >
                    <div
                      style={{
                        height: 180,
                        background: "#F8F8F8",
                        position: "relative",
                      }}
                    >
                      {p.featuredImage?.url ? (
                        <img
                          src={cardImageUrl(p.featuredImage.url, 400) || p.featuredImage.url}
                          alt={p.title}
                          width={400}
                          height={400}
                          loading="lazy"
                          style={{ width: "100%", height: "100%", objectFit: "cover" }}
                        />
                      ) : null}
                    </div>
                    <div style={{ padding: "16px 20px" }}>
                      <h3 style={{ fontSize: 16, fontWeight: 700, color: "#111111", margin: "0 0 8px", lineHeight: 1.4 }}>
                        {p.title}
                      </h3>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#AAAAAA" }}>
                        <span>{formatDate(p.publishedAt || p.createdAt)}</span>
                        <span>{p.readTime || 3} min read</span>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
