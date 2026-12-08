import Link from "next/link";
import { CarStageScene } from "@/components/store/CarStageScene";
import { ROBOTS_NOINDEX_FOLLOW } from "@/lib/seo/robotsMeta";

export const metadata = {
  title: "Post unavailable | CrazzyCars.pk",
  robots: ROBOTS_NOINDEX_FOLLOW,
};

export default function PostNotFound() {
  return (
    <div className="lrx">
      <div className="lrx__stage lrx__stage--css">
        <div className="lrx__fallback lrx__fallback--solo">
          <CarStageScene size="lg" caption="Detour — this post is parked" />
        </div>
        <div className="lrx__vignette" aria-hidden="true" />
      </div>
      <div className="lrx__panel">
        <p className="lrx__eyebrow">Post</p>
        <h1 className="lrx__title">This post is unavailable</h1>
        <p className="lrx__blurb">
          It may have been updated or removed. Jump back to the shop or browse guides while we keep
          the lane clear.
        </p>
        <div className="lrx__body">
          <div className="lrx__links">
            <Link href="/blogs" className="lrx__primary">
              Browse guides
            </Link>
            <Link href="/">Home</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
