import Link from "next/link";
import { COD_ADVANCE_AMOUNT, PREPAID_DISCOUNT_PERCENT } from "@/config/checkout-money";
import { formatPkrAmount } from "@/lib/storePolicyCopy";

/**
 * Homepage hero: real text (sharp and readable on phones), the brand's white Civic Type R
 * on the right, and a road strip whose lane markings move (CSS only — no client JS).
 * Prepaid % comes from live Settings.storePayment (passed from the server page).
 */
export default function BrandHero({ prepaidPercent: prepaidPercentProp } = {}) {
  const prepaidPercent =
    Number(prepaidPercentProp) > 0 ? Number(prepaidPercentProp) : PREPAID_DISCOUNT_PERCENT;
  return (
    <section className="brand-hero" aria-label="CrazzyCars.pk">
      <div className="brand-hero__inner">
        {/* Visual first in DOM so the LCP <img> is parsed early; mobile CSS order keeps it in-viewport. */}
        <div className="brand-hero__visual" aria-hidden>
          <picture>
            <source media="(min-width: 768px)" srcSet="/hero/civic-night-1205.webp" />
            <img
              src="/hero/civic-night-760.webp"
              srcSet="/hero/civic-night-760.webp 760w, /hero/civic-night-1205.webp 1205w"
              alt="Honda Civic at night — car accessories from CrazzyCars.pk"
              width={1205}
              height={576}
              sizes="(max-width: 767px) 100vw, 55vw"
              fetchPriority="high"
              loading="eager"
              decoding="async"
              className="brand-hero__car"
            />
          </picture>
        </div>
        <div className="brand-hero__copy">
          <p className="brand-hero__kicker">Body kits · LED lighting · Carbon accessories</p>
          <h1
            className="brand-hero__seo-h1"
            style={{
              fontSize: "clamp(1.1rem, 2.6vw, 1.45rem)",
              fontWeight: 700,
              margin: "0 0 8px",
              color: "#F8FAFC",
              textShadow: "0 1px 2px rgba(0,0,0,0.55), 0 0 18px rgba(0,0,0,0.35)",
              letterSpacing: "0.01em",
            }}
          >
            Car Accessories in Pakistan – CrazzyCars.pk Gujranwala
          </h1>
          <p className="tagline brand-hero__title">
            Gaari Wohi,
            <br />
            <span>Andaz Naya.</span>
          </p>
          <p className="brand-hero__sub">
            Accessories made for your exact car, delivered across Pakistan with Cash on Delivery.
          </p>
          <div className="brand-hero__offers">
            <span className="brand-hero__coupon">
              <strong>{prepaidPercent}% OFF</strong> when you pay in full
            </span>
            <Link href="/advance-payment" className="brand-hero__offer-link">
              COD booking from {formatPkrAmount(COD_ADVANCE_AMOUNT)}
            </Link>
          </div>
          <div className="brand-hero__actions">
            <Link href="/shop" className="brand-hero__btn brand-hero__btn--primary">
              Shop now <span aria-hidden>→</span>
            </Link>
            <Link href="/cars" className="brand-hero__btn brand-hero__btn--ghost">
              Find parts for my car
            </Link>
          </div>
        </div>
      </div>
      <div className="brand-hero__road" aria-hidden>
        <span className="brand-hero__lane" />
      </div>
    </section>
  );
}
