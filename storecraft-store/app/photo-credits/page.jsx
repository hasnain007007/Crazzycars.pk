import { realCarPhoto } from "@/lib/realCars";
import { REAL_CAR_CREDITS } from "@/lib/realCarCredits";
import { buildPageMetadata } from "@/lib/pageMetadata";

export const metadata = {
  ...buildPageMetadata({
    title: "Car Photo Credits | CrazzyCars.pk",
    description:
      "The car photos on CrazzyCars.pk are real photographs of real cars. See who took each photo, its licence and the original picture.",
    path: "/photo-credits",
    absoluteTitle: true,
  }),
  robots: { index: false, follow: true },
};

const SMALL_WORDS = { byd: "BYD", mg: "MG", hs: "HS", dfsk: "DFSK", baic: "BAIC", brv: "BR-V", bj40: "BJ40", hev: "HEV", shsp: "SHS-P", es: "ES", gp5: "GP5", um: "UM", tm: "TM", ad: "AD", genx120: "GRX120" };

/** "honda-civic-x-2016-2021" → "Honda Civic X 2016–2021" */
function carName(slug) {
  return slug
    .replace(/-(\d{4})-(\d{4}|present)$/, (_, a, b) => ` ${a}–${b === "present" ? "now" : b}`)
    .split(/[- ]/)
    .map((w) => SMALL_WORDS[w] || w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export default function PhotoCreditsPage() {
  return (
    <main className="store-container mx-auto max-w-5xl px-4 py-8 md:py-12">
      <h1 className="font-heading text-3xl font-bold text-[#111111] md:text-4xl">Car photo credits</h1>
      <p className="mt-3 max-w-[65ch] text-[15px] leading-relaxed text-[#374151]">
        The cars on our banners and car pages are real cars, photographed by the people below. They shared their photos
        under free licences. We cut each car out of its background, covered the number plate, repainted the car silver so every
        car on the site matches, and added a shadow on the floor. Where the licence is “BY-SA”, our changed photo is shared under that same licence.
      </p>
      <p className="mt-2 max-w-[65ch] text-[15px] leading-relaxed text-[#374151]">
        The photographers do not work for CrazzyCars.pk and have not checked our products.
      </p>
      <ul className="m-0 mt-8 grid list-none gap-x-8 p-0 md:grid-cols-2">
        {REAL_CAR_CREDITS.map((c) => (
          <li key={c.page} className="flex items-center gap-4 border-b border-[#E5E7EB] py-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={realCarPhoto(c.slugs[0])}
              alt=""
              width={72}
              height={72}
              loading="lazy"
              decoding="async"
              className="h-[72px] w-[72px] shrink-0 rounded-lg"
            />
            <div className="min-w-0 text-[14px] leading-snug text-[#374151]">
              <p className="m-0 font-semibold text-[#111111]">
                {c.slugs.map(carName).join(", ")}
                {c.rear ? " (from behind)" : ""}
              </p>
              <p className="m-0 mt-1 break-words">
                <a href={c.page} target="_blank" rel="noopener nofollow" className="underline underline-offset-2">
                  {c.title}
                </a>{" "}
                by {c.by},{" "}
                <a href={c.licenceUrl} target="_blank" rel="noopener nofollow license" className="underline underline-offset-2">
                  {c.licence}
                </a>
              </p>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
