import Link from "next/link";
import { realCarCutout } from "@/lib/realCars";
import { TRY_ON_PUBLIC } from "@/lib/tryOn/public.mjs";

const CAR = "honda-civic-x-2016-2021";
/** Same photo with our splitter, skirts, mirror covers and louvers on it, made with /try-on. */
const WITH_PARTS = "/try-on/band-civic-x.webp";

/** Homepage: the same real car without and with parts, and the way to do it on your own car. */
export default function TryOnBand() {
  if (!TRY_ON_PUBLIC) return null;
  const car = realCarCutout(CAR);
  return (
    <section className="store-container" aria-labelledby="tryband-h">
      <div className="tryband">
        <div className="tryband__copy">
          <h2 id="tryband-h">See it on your car first</h2>
          <p>Pick your car, put splitters, skirts and mirror covers on it and check the look. You can use a photo of your own car too.</p>
          <Link href="/try-on" className="tryband__go">
            Try parts on my car
          </Link>
        </div>
        <div className="tryband__car" role="img" aria-label="White Honda Civic X, first without and then with a front splitter, side skirts and mirror covers">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={car.src} width={car.width} height={car.height} alt="" loading="lazy" decoding="async" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="tryband__with" src={WITH_PARTS} width={car.width} height={car.height} alt="" loading="lazy" decoding="async" />
          <span className="tryband__line" aria-hidden />
          <Link href="/photo-credits" prefetch={false} className="tryband__credit">
            Photo credits
          </Link>
        </div>
      </div>
    </section>
  );
}
