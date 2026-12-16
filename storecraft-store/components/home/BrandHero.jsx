import Link from "next/link";
import HeroCars from "@/components/home/HeroCars";
import { COD_ADVANCE_AMOUNT, PREPAID_DISCOUNT_PERCENT } from "@/config/checkout-money";
import { formatPkrAmount } from "@/lib/storePolicyCopy";

/**
 * Homepage banner: pick your car, see a real photo of it, go straight to its parts (HeroCars).
 * Prepaid % comes from live Settings.storePayment (passed from the server page).
 * Styles: `.brand-hero` / `.hc` in globals.css, first-paint copy in lib/criticalCss.js.
 */
export default function BrandHero({ prepaidPercent: prepaidPercentProp } = {}) {
  const prepaidPercent =
    Number(prepaidPercentProp) > 0 ? Number(prepaidPercentProp) : PREPAID_DISCOUNT_PERCENT;
  return (
    <section className="brand-hero" aria-label="CrazzyCars.pk">
      <HeroCars
        head={
          <>
            <h1 className="brand-hero__h1">Car Accessories in Pakistan – CrazzyCars.pk Gujranwala</h1>
            <p className="tagline brand-hero__title">
              Gaari Wohi, <span>Andaz Naya.</span>
            </p>
            <p className="brand-hero__sub">
              Choose your car. See the parts made for it, delivered across Pakistan with Cash on Delivery.
            </p>
          </>
        }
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
