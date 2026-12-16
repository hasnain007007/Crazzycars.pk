import Link from "next/link";
import HeroStage from "@/components/home/HeroStage";
import { COD_ADVANCE_AMOUNT, PREPAID_DISCOUNT_PERCENT } from "@/config/checkout-money";
import { formatPkrAmount } from "@/lib/storePolicyCopy";

/**
 * Homepage banner: real text from the server, with the live 3D show car behind it (HeroStage).
 * Prepaid % comes from live Settings.storePayment (passed from the server page).
 * Styles: `.brand-hero` / `.h3d` in globals.css, first-paint copy in lib/criticalCss.js.
 */
export default function BrandHero({ prepaidPercent: prepaidPercentProp } = {}) {
  const prepaidPercent =
    Number(prepaidPercentProp) > 0 ? Number(prepaidPercentProp) : PREPAID_DISCOUNT_PERCENT;
  return (
    <section className="brand-hero" aria-label="CrazzyCars.pk">
      <div className="brand-hero__copy">
        <h1 className="brand-hero__h1">Car Accessories in Pakistan – CrazzyCars.pk Gujranwala</h1>
        <p className="tagline brand-hero__title">
          Gaari Wohi, <span>Andaz Naya.</span>
        </p>
        <p className="brand-hero__sub">
          Accessories made for your exact car, delivered across Pakistan with Cash on Delivery.
        </p>
        <div className="brand-hero__actions">
          <Link href="/shop" className="brand-hero__btn brand-hero__btn--primary">
            Shop now <span aria-hidden>→</span>
          </Link>
          <Link href="/cars" className="brand-hero__btn brand-hero__btn--ghost">
            Find parts for my car
          </Link>
        </div>
        <p className="brand-hero__offers">
          <strong>{prepaidPercent}% off</strong> when you pay in full ·{" "}
          <Link href="/advance-payment">COD booking from {formatPkrAmount(COD_ADVANCE_AMOUNT)}</Link>
        </p>
      </div>
      <HeroStage />
      <p className="brand-hero__credit">
        3D car: “Car Concept”,{" "}
        <a href="https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept" rel="noopener nofollow" target="_blank">
          Eric Chadwick / DGG
        </a>
        , <a href="https://creativecommons.org/licenses/by/4.0/" rel="noopener nofollow license" target="_blank">CC BY 4.0</a>, modified.
      </p>
    </section>
  );
}
