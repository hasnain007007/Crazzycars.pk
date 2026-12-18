import Link from "next/link";
import { notFound } from "next/navigation";
import { FOUNDER, FOUNDER_PATH, founderLdId } from "@/config/founder";
import { buildPageMetadata } from "@/lib/pageMetadata";
import { withSafeMetadata } from "@/lib/safeMetadata";
import { safeJsonLd } from "@/lib/safeJsonLd";
import { getSiteUrl } from "@/lib/siteUrl";
import { breadcrumbJsonLd } from "@/lib/seo/jsonld";
import { INSIGHTS_PATH, getInsights, insightsPublished } from "@/lib/insights/loadInsights";
import { verifyInsightsPreview } from "@/lib/insights/previewToken";

const SITE = getSiteUrl().replace(/\/+$/, "");
const TITLE = "Car Accessories in Pakistan 2026: What Buyers Order | CrazzyCars.pk";
const DESCRIPTION =
  "Anonymised 2026 order data from CrazzyCars.pk: the cars, product types, cities and provinces that order most, typical order value, COD share and busiest times.";

async function access(searchParams) {
  const sp = (await searchParams) || {};
  const preview = verifyInsightsPreview(sp.preview);
  const published = await insightsPublished();
  return { preview, published, visible: published || preview };
}

export const generateMetadata = withSafeMetadata(async function insightsMetadata({ searchParams }) {
  const { published, visible } = await access(searchParams);
  if (!visible) return { title: "Not found", robots: { index: false, follow: false } };
  const meta = buildPageMetadata({ title: TITLE, description: DESCRIPTION, path: INSIGHTS_PATH, absoluteTitle: true });
  return published ? meta : { ...meta, robots: { index: false, follow: false } };
});

const fmt = (n) => Number(n || 0).toLocaleString("en-PK");
const day = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Karachi" });

function Table({ caption, rows, sample, unit = "orders", note }) {
  if (!rows?.length) return null;
  return (
    <figure className="mb-8">
      <table className="w-full border-collapse text-sm">
        <caption className="mb-2 text-left text-base font-bold text-zinc-900">{caption}</caption>
        <thead>
          <tr className="border-b border-zinc-300 text-left text-zinc-600">
            <th className="py-2 pr-3 font-semibold">#</th>
            <th className="py-2 pr-3 font-semibold">Name</th>
            <th className="py-2 pr-3 text-right font-semibold">{unit}</th>
            <th className="py-2 text-right font-semibold">Share</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.label} className="border-b border-zinc-100">
              <td className="py-2 pr-3 text-zinc-500">{i + 1}</td>
              <td className="py-2 pr-3 text-zinc-900">{r.label}</td>
              <td className="py-2 pr-3 text-right tabular-nums">{fmt(r.count)}</td>
              <td className="py-2 text-right tabular-nums">{r.share}%</td>
            </tr>
          ))}
        </tbody>
      </table>
      <figcaption className="mt-2 text-xs text-zinc-500">
        Sample: {fmt(sample)} orders.{note ? ` ${note}` : ""}
      </figcaption>
    </figure>
  );
}

export default async function InsightsPage({ searchParams }) {
  const { visible, published } = await access(searchParams);
  if (!visible) notFound();
  const d = await getInsights();
  if (!d || !d.sampleSize) notFound();

  const periodText = `${day(d.period.from)} to ${day(d.period.to)}`;
  const url = `${SITE}${INSIGHTS_PATH}`;
  const datasetLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    "@id": `${url}#dataset`,
    name: "Car accessory orders in Pakistan, 2026 (CrazzyCars.pk, anonymised)",
    description: DESCRIPTION,
    url,
    creator: { "@type": "Organization", name: "CrazzyCars.pk", url: SITE },
    author: { "@id": founderLdId(SITE), "@type": "Person", name: FOUNDER.name },
    temporalCoverage: `${d.period.from.slice(0, 10)}/${d.period.to.slice(0, 10)}`,
    spatialCoverage: { "@type": "Place", name: "Pakistan" },
    variableMeasured: [
      "Orders by car model",
      "Orders by product type",
      "Orders by province",
      "Orders by city",
      "Median order value",
      "Cash on delivery share",
      "Orders by weekday and hour",
    ],
    isAccessibleForFree: true,
    license: "https://creativecommons.org/licenses/by/4.0/",
    dateModified: d.computedAt,
  };
  const crumbs = breadcrumbJsonLd([
    { name: "Home", url: "/" },
    { name: "Car accessories in Pakistan 2026", url: INSIGHTS_PATH },
  ]);

  return (
    <div className="store-container max-w-3xl py-10">
      {published ? (
        <>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(datasetLd) }} />
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(crumbs) }} />
        </>
      ) : (
        <p className="mb-6 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Preview only. This page is not public yet: publish it in Admin → Blog manager → Insights page.
        </p>
      )}
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-zinc-500">
        <Link href="/">Home</Link> / <span aria-current="page">Car accessories in Pakistan 2026</span>
      </nav>
      <h1 className="mb-3 text-3xl font-bold text-zinc-900">Car accessories in Pakistan 2026: what buyers actually order</h1>
      <p className="mb-2 text-sm text-zinc-600">
        By <Link href={FOUNDER_PATH} rel="author" className="underline">{FOUNDER.name}</Link> · Updated {day(d.computedAt)}
      </p>
      <div className="mb-8 rounded-md border border-zinc-200 bg-zinc-50 p-4 text-[15px] leading-relaxed text-zinc-800">
        <strong>Quick answer:</strong> across {fmt(d.sampleSize)} CrazzyCars.pk orders placed {periodText},
        {d.topCars.rows[0] ? ` ${d.topCars.rows[0].label} owners ordered most (${d.topCars.rows[0].share}% of car-specific orders),` : ""}
        {d.cod.share ? ` ${d.cod.share}% paid cash on delivery,` : ""}
        {d.orderValue.band ? ` and the median order was Rs ${fmt(d.orderValue.band.median)}.` : ""}
      </div>

      <h2 className="mb-3 text-xl font-bold text-zinc-900">Where do these numbers come from?</h2>
      <p className="mb-8 text-[15px] leading-relaxed text-zinc-700">
        Every figure below is counted from real orders on CrazzyCars.pk between {periodText}, excluding cancelled and test
        orders. No names, phone numbers or addresses are used. Cities with fewer than 5 orders are grouped as &quot;other
        cities&quot;. The page recalculates once a day.
      </p>

      <h2 className="mb-3 text-xl font-bold text-zinc-900">Which cars get the most accessories?</h2>
      <Table caption="Top 10 car models by orders" rows={d.topCars.rows} sample={d.topCars.sample} note="Only orders with a car-specific part; universal items are left out." />

      <h2 className="mb-3 text-xl font-bold text-zinc-900">What do Pakistani car owners buy most?</h2>
      <Table caption="Top 10 product types by orders" rows={d.topTypes.rows} sample={d.topTypes.sample} note="An order with two types counts once in each." />

      <h2 className="mb-3 text-xl font-bold text-zinc-900">Which provinces and cities order most?</h2>
      <Table caption="Orders by province" rows={d.provinces.rows} sample={d.provinces.sample} note="Only orders whose city we could match to a province." />
      <Table
        caption="Top cities"
        rows={d.topCities.rows}
        sample={d.topCities.sample}
        note={d.topCities.other ? `${fmt(d.topCities.other)} orders came from other cities and towns.` : ""}
      />

      <h2 className="mb-3 text-xl font-bold text-zinc-900">How much does a typical order cost, and how do people pay?</h2>
      <ul className="mb-8 list-disc space-y-2 pl-5 text-[15px] text-zinc-700">
        {d.orderValue.band ? (
          <li>
            Typical order value: Rs {fmt(d.orderValue.band.lo)}–{fmt(d.orderValue.band.hi)} (median Rs {fmt(d.orderValue.band.median)};
            sample {fmt(d.orderValue.sample)} orders).
          </li>
        ) : null}
        <li>
          Cash on delivery: {d.cod.share}% of orders ({fmt(d.cod.count)} of {fmt(d.cod.sample)}). The rest paid online in advance.
        </li>
      </ul>

      <h2 className="mb-3 text-xl font-bold text-zinc-900">When do people order?</h2>
      <Table caption="Orders by day of the week (Pakistan time)" rows={d.busiestDays.rows} sample={d.busiestDays.sample} />
      <Table caption="Five busiest hours (Pakistan time)" rows={d.busiestHours.rows} sample={d.busiestHours.sample} />

      <p className="mt-10 text-sm text-zinc-500">
        You may quote these figures with a link to this page. Shop by car on the <Link href="/cars" className="underline">car page</Link> or
        see <Link href="/categories" className="underline">all categories</Link>.
      </p>
    </div>
  );
}
