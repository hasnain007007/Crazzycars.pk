import Link from "next/link";
import BrandStage from "@/components/home/BrandStage";
import { COD_ADVANCE_AMOUNT, PREPAID_DISCOUNT_PERCENT } from "@/config/checkout-money";
import { formatPkrAmount } from "@/lib/storePolicyCopy";
import { HERO_SLIDES } from "@/lib/heroSlides";
import { realCarCutout } from "@/lib/realCars";

/**
 * Homepage banner: the CrazzyCars.pk brand, a few slides on real (silver) cars (BrandStage).
 * Prepaid % comes from live Settings.storePayment (passed from the server page).
 * Styles: `.brand-hero` / `.pst` in globals.css, first-paint part in lib/criticalCss.js.
 */
export default function BrandHero({ prepaidPercent: prepaidPercentProp } = {}) {
  const prepaidPercent =
    Number(prepaidPercentProp) > 0 ? Number(prepaidPercentProp) : PREPAID_DISCOUNT_PERCENT;
  const slides = HERO_SLIDES.map((s) => {
    const cut = realCarCutout(s.car.slug, s.car.rear);
    return {
      ...s,
      line: s.line.replace("{prepaid}", String(prepaidPercent)),
      car: { ...s.car, src: cut?.src || "", small: cut?.small || "", h: cut?.height || 540 },
    };
  });
  return (
    <section className="brand-hero" aria-label="CrazzyCars.pk">
      <BrandStage
        slides={slides}
        head={<h1 className="brand-hero__h1">Car Accessories in Pakistan – CrazzyCars.pk Gujranwala</h1>}
        foot={
          <p className="brand-hero__offers">
            <strong>{prepaidPercent}% off</strong> when you pay in full ·{" "}
            <Link href="/advance-payment">COD booking from {formatPkrAmount(COD_ADVANCE_AMOUNT)}</Link>
          </p>
        }
      />
    </section>
  );
}
