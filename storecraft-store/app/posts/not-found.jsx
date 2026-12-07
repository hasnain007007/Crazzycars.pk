import Link from "next/link";
import { CarStageScene } from "@/components/store/CarStageScene";
import { ROBOTS_NOINDEX_FOLLOW } from "@/lib/seo/robotsMeta";

export const metadata = {
  title: "Post unavailable | CrazzyCars.pk",
  robots: ROBOTS_NOINDEX_FOLLOW,
};

export default function PostNotFound() {
  return (
    <section className="ccs-page mx-auto flex min-h-[50vh] max-w-lg flex-col items-center px-4 py-16 text-center">
      <CarStageScene size="md" caption="Detour — this post is parked" />
      <h1 className="ccs-page__title mt-2 text-2xl font-bold text-zinc-900 md:text-3xl">
        This post is unavailable
      </h1>
      <p className="ccs-page__blurb mt-3 text-zinc-600 leading-relaxed">
        It may have been updated or removed. Jump back to the shop or browse guides while we keep the lane clear.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/blogs"
          className="ccs-page__btn inline-flex rounded-full bg-red-700 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-red-800"
        >
          Browse guides
        </Link>
        <Link
          href="/"
          className="inline-flex rounded-full border border-zinc-300 px-6 py-2.5 text-sm font-semibold text-zinc-800 transition hover:border-red-700 hover:text-red-700"
        >
          Home
        </Link>
      </div>
    </section>
  );
}
