import BrandShowcase from "@/components/home/BrandShowcase";
import { COD_ADVANCE_AMOUNT, PREPAID_DISCOUNT_PERCENT } from "@/config/checkout-money";
import { formatPkrAmount } from "@/lib/storePolicyCopy";
import { HERO_PRODUCTS } from "@/lib/heroSlides";
import { productPath } from "@/lib/productPath";

/**
 * Homepage banner: the CrazzyCars.pk brand on a dark night stage, best sellers under a spotlight
 * (BrandShowcase). `heroProducts` is slug → { price, regular } from lib/serverHeroSlides.js;
 * a product that is not on sale on the website is left out. Prepaid % comes from live settings.
 * Styles: `.brand-hero` / `.bsx` in globals.css, first-paint part in lib/criticalCss.js.
 */
export default function BrandHero({ prepaidPercent: prepaidPercentProp, heroProducts = {}, activeProductCount = null } = {}) {
  const prepaidPercent =
    Number(prepaidPercentProp) > 0 ? Number(prepaidPercentProp) : PREPAID_DISCOUNT_PERCENT;
  const shown = HERO_PRODUCTS.filter((p) => heroProducts?.[p.slug]);
  // No prices (database down)? Still show the products, just without prices.
  const products = (shown.length >= 3 ? shown : HERO_PRODUCTS).map((p) => {
    const live = heroProducts?.[p.slug];
    return {
      ...p,
      href: productPath(p.slug),
      price: live ? formatPkrAmount(live.price) : "",
      was: live && live.regular > live.price ? formatPkrAmount(live.regular) : "",
    };
  });
  const count = Number(activeProductCount) >= 100 ? `${Math.floor(Number(activeProductCount) / 100) * 100}+` : "";
  return (
    <section className="brand-hero" aria-label="CrazzyCars.pk">
      <BrandShowcase
        products={products}
        count={count}
        prepaidPercent={prepaidPercent}
        booking={formatPkrAmount(COD_ADVANCE_AMOUNT)}
      />
    </section>
  );
}
