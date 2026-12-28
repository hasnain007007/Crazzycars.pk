"use client";

import { useEffect, useRef, useState } from "react";
import GoogleReviewCard from "@/components/store/GoogleReviewCard";

/** Shrinks a phone photo to a JPEG (longest side 1280px) so it uploads fast on mobile data. */
function shrinkPhoto(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("bad image"));
    };
    img.src = url;
  });
}

const RATING_WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

const field = {
  width: "100%",
  boxSizing: "border-box",
  padding: "11px 12px",
  borderRadius: 8,
  border: "1px solid #cfcfcf",
  background: "#fff",
  color: "#111",
  fontSize: 16,
};

const notice = (green) => ({
  marginTop: 24,
  padding: 18,
  borderRadius: 10,
  border: `1px solid ${green ? "#86efac" : "#e5e7eb"}`,
  background: green ? "#f0fdf4" : "#f9fafb",
  color: green ? "#166534" : "#374151",
  lineHeight: 1.6,
});

/** One product at a time: stars are enough, words are welcome. */
export function OrderReviewForm({
  orderId,
  token,
  products = [],
  alreadyReviewed = false,
  defaultName = "",
  defaultLocation = "",
  defaultRating = 0,
}) {
  const [index, setIndex] = useState(0);
  const [saved, setSaved] = useState(0);
  const [name, setName] = useState(defaultName);
  const [rating, setRating] = useState(defaultRating);
  const [body, setBody] = useState("");
  const [photo, setPhoto] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const product = products[index];
  const topRef = useRef(null);
  // After sending, the next product (or the thank you) must be on screen, not above it.
  useEffect(() => {
    if (index > 0) topRef.current?.scrollIntoView({ block: "center" });
  }, [index]);

  function next() {
    setIndex((i) => i + 1);
    setRating(0);
    setBody("");
    setPhoto("");
    setError("");
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    if (!rating) {
      setError("Please tap a star first.");
      return;
    }
    if (body.trim() && body.trim().length < 10) {
      setError("Please write a few more words, or leave the box empty.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/reviews/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          token,
          productId: product.productId || undefined,
          productSlug: product.slug || undefined,
          name,
          location: defaultLocation,
          rating,
          body,
          ...(photo ? { photo } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setError(data.error || "Could not send your review. Please try again.");
        return;
      }
      setSaved((n) => n + 1);
      next();
    } catch {
      setError("No connection. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!products.length && !alreadyReviewed) {
    // Never show an empty form: explain and offer Google instead.
    return (
      <div style={notice(false)}>
        <p style={{ margin: 0 }}>
          We couldn’t load the products for this order. Please message us on WhatsApp and we’ll send a fresh
          review link, or share your experience on Google below.
        </p>
        <GoogleReviewCard variant="delivered" compact className="grc--after-review" />
      </div>
    );
  }

  if (!product) {
    return (
      <div ref={topRef} style={{ ...notice(true), scrollMarginTop: 160 }} role="status">
        <strong>{saved || alreadyReviewed ? "Thank you!" : "No problem."}</strong>{" "}
        {saved
          ? `We check every review before it shows on the product page.`
          : alreadyReviewed
            ? "You have already reviewed this order."
            : "You can come back to this link any time in the next 30 days."}
        {/* Shown to EVERY reviewer, whatever rating they gave — no review gating (Google policy). */}
        <GoogleReviewCard variant="delivered" compact className="grc--after-review" />
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} style={{ marginTop: 18, display: "grid", gap: 14 }}>
      {products.length > 1 ? (
        <p ref={topRef} style={{ margin: 0, fontSize: 13, color: "#555" }}>
          Product {index + 1} of {products.length}
          {saved ? " · Thank you, that one is sent" : ""}
        </p>
      ) : null}

      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        {product.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.image}
            alt=""
            width={64}
            height={64}
            style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 8, border: "1px solid #e5e5e5", flexShrink: 0 }}
          />
        ) : null}
        <p style={{ margin: 0, fontSize: 15, fontWeight: 600, color: "#111", lineHeight: 1.4 }}>{product.name}</p>
      </div>

      <div role="radiogroup" aria-label="Your rating">
        <div style={{ display: "flex", gap: 4 }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={`${n} out of 5, ${RATING_WORDS[n]}`}
              onClick={() => {
                setRating(n);
                setError("");
              }}
              style={{
                width: 48,
                height: 48,
                fontSize: 38,
                lineHeight: 1,
                padding: 0,
                border: "none",
                background: "transparent",
                cursor: "pointer",
                color: n <= rating ? "#C41E1E" : "#c9c9c9",
              }}
            >
              ★
            </button>
          ))}
        </div>
        <p style={{ margin: "4px 0 0", fontSize: 14, color: "#444", minHeight: 20 }}>
          {rating ? RATING_WORDS[rating] : "Tap a star"}
        </p>
      </div>

      <label style={{ display: "grid", gap: 6, fontSize: 14, fontWeight: 600, color: "#111" }}>
        <span>
          Anything to add? <span style={{ fontWeight: 400, color: "#555" }}>(optional)</span>
        </span>
        <textarea name="review"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={2}
          maxLength={4000}
          placeholder="Did it fit? How is the quality?"
          style={{ ...field, resize: "vertical" }}
        />
      </label>

      <label style={{ display: "grid", gap: 6, fontSize: 14, fontWeight: 600, color: "#111" }}>
        <span>
          Photo of the part fitted <span style={{ fontWeight: 400, color: "#555" }}>(optional)</span>
        </span>
        <input name="photo"
          type="file"
          accept="image/*"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return setPhoto("");
            try {
              setPhoto(await shrinkPhoto(file));
            } catch {
              setPhoto("");
              setError("That photo could not be read. Try another one, or send the review without it.");
            }
          }}
          style={{ fontSize: 14 }}
        />
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="Your photo" style={{ width: 96, height: 96, objectFit: "cover", borderRadius: 8, border: "1px solid #e5e7eb" }} />
        ) : null}
      </label>

      <label style={{ display: "grid", gap: 6, fontSize: 14, fontWeight: 600, color: "#111" }}>
        <span>
          Your name <span style={{ fontWeight: 400, color: "#555" }}>(shown with the review)</span>
        </span>
        <input name="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} autoComplete="name" style={field} />
      </label>

      {error ? (
        <p style={{ margin: 0, color: "#b91c1c", fontSize: 14 }} role="alert">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={submitting}
        style={{
          padding: "14px 18px",
          borderRadius: 8,
          border: "none",
          background: "#C41E1E",
          color: "#fff",
          fontSize: 16,
          fontWeight: 700,
          cursor: submitting ? "wait" : "pointer",
          opacity: submitting ? 0.7 : 1,
        }}
      >
        {submitting ? "Sending…" : "Send review"}
      </button>
      {products.length > 1 ? (
        <button
          type="button"
          onClick={next}
          disabled={submitting}
          style={{ padding: 10, border: "none", background: "none", color: "#444", fontSize: 14, textDecoration: "underline", cursor: "pointer" }}
        >
          Skip this one
        </button>
      ) : null}
    </form>
  );
}
