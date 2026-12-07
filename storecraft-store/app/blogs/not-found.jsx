import Link from "next/link";
import { CarStageScene } from "@/components/store/CarStageScene";
import { ROBOTS_NOINDEX_FOLLOW } from "@/lib/seo/robotsMeta";

export const metadata = {
  title: "Article unavailable | CrazzyCars.pk",
  robots: ROBOTS_NOINDEX_FOLLOW,
};

export default function BlogNotFound() {
  return (
    <section className="ccs-page mx-auto flex min-h-[50vh] max-w-lg flex-col items-center px-4 py-16 text-center">
      <CarStageScene size="md" caption="This story left the garage" />
      <h1 className="ccs-page__title mt-2 text-2xl font-bold text-zinc-900 md:text-3xl">
        This article is offline
      </h1>
      <p className="ccs-page__blurb mt-3 text-zinc-600 leading-relaxed">
        The guide you opened may have moved. Browse the latest fitment tips and install notes instead.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/blogs"
          className="ccs-page__btn inline-flex rounded-full bg-red-700 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-red-800"
        >
          Back to blog
        </Link>
        <Link
          href="/shop"
          className="inline-flex rounded-full border border-zinc-300 px-6 py-2.5 text-sm font-semibold text-zinc-800 transition hover:border-red-700 hover:text-red-700"
        >
          Shop accessories
        </Link>
      </div>
    </section>
  );
}
