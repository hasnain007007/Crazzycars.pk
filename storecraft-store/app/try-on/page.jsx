import { dbConnect } from "@/lib/db";
import { buildPageMetadata } from "@/lib/pageMetadata";
import { withSafeMetadata } from "@/lib/safeMetadata";
import { loadShopByCarIndex } from "@/lib/vehiclePageData";
import { realCarCutout } from "@/lib/realCars";
import { REAL_CAR_CREDITS } from "@/lib/realCarCredits";
import TryOn from "@/components/try-on/TryOn";
import "./try-on.css";

export const revalidate = 300;

export const generateMetadata = withSafeMetadata(async function tryOnMetadata() {
  return buildPageMetadata({
    title: "See Parts on Your Car Before You Buy | CrazzyCars.pk",
    description:
      "Pick your car, put splitters, side skirts, mirror covers and louvers on it and see the look. Use our photo or a photo of your own car. Cash on Delivery in Pakistan.",
    path: "/try-on",
    absoluteTitle: true,
  });
});

function years(v) {
  if (!v.yearFrom) return "";
  return v.yearTo == null || Number(v.yearTo) >= new Date().getFullYear() ? `${v.yearFrom}–now` : `${v.yearFrom}–${v.yearTo}`;
}

const credit = (slug, rear) => {
  const c = REAL_CAR_CREDITS.find((x) => x.slugs.includes(slug) && Boolean(x.rear) === rear);
  return c ? `Photo: ${c.by}, ${c.licence}` : "";
};

export default async function TryOnPage() {
  let vehicles = [];
  try {
    await dbConnect();
    vehicles = await loadShopByCarIndex();
  } catch (err) {
    console.error("[try-on] cars failed:", err?.message || err);
  }
  const cars = vehicles.map((v) => {
    const slug = String(v.slug);
    const name = String(v.displayName || "").trim();
    const y = years(v);
    return {
      slug,
      make: v.make || "Other",
      name,
      label: y && !name.includes(String(v.yearFrom)) ? `${name} (${y})` : name,
      credit: realCarCutout(slug) ? credit(slug, false) : "",
      rearCredit: realCarCutout(slug, true) ? credit(slug, true) : "",
    };
  });
  return (
    <main className="store-container mx-auto w-full max-w-[1240px] px-4 py-5 md:py-8">
      <TryOn cars={cars} />
    </main>
  );
}
