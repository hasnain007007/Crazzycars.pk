import Link from "next/link";
import { carPlaceFor } from "@/lib/carPlace";
import { realCarCutout } from "@/lib/realCars";
import { tryOnPartFor } from "@/lib/tryOn/parts";
import { TRY_ON_PUBLIC } from "@/lib/tryOn/public.mjs";
import { shapesOnCar } from "@/lib/tryOn/shapes";

/**
 * Product page: a real photo of the car this part is made for, so the shopper sees their own car.
 * Only for parts tied to a car we have a real photo of; universal parts show nothing.
 */
export default function FitsCar({ product, carLinks }) {
  const part = TRY_ON_PUBLIC ? tryOnPartFor(product) : "";
  const car = (Array.isArray(carLinks) ? carLinks : []).find((c) => realCarCutout(c?.slug));
  if (!car) return null;
  const photo = realCarCutout(car.slug);
  const place = carPlaceFor(product);
  const href = car.href || `/cars/${car.slug}`;
  return (
    <section className="fitcar" aria-labelledby="fitcar-h">
      <div className="fitcar__copy">
        <p className="fitcar__lead">This part is made for the</p>
        <h2 id="fitcar-h" className="fitcar__name">
          {car.label}
        </h2>
        {place ? <p className="fitcar__place">Goes on: {place.toLowerCase()}</p> : null}
        {part && product?.slug && shapesOnCar(car.slug, part, part.startsWith("rear-")).length ? (
          <Link href={`/try-on?car=${car.slug}&part=${product.slug}`} prefetch={false} rel="nofollow" className="fitcar__try">
            Try it on the car
          </Link>
        ) : null}
        <Link href={href} className="fitcar__all">
          All parts for this car
        </Link>
      </div>
      <div className="fitcar__photo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo.src} width={photo.width} height={photo.height} alt={`${car.label}, real photo`} loading="lazy" decoding="async" />
        <Link href="/photo-credits" prefetch={false}>
          Photo credits
        </Link>
      </div>
    </section>
  );
}
