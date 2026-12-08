import Link from "next/link";
import { CarStageScene } from "@/components/store/CarStageScene";
import { ROBOTS_NOINDEX_FOLLOW } from "@/lib/seo/robotsMeta";

export const metadata = {
  title: "Article unavailable | CrazzyCars.pk",
  robots: ROBOTS_NOINDEX_FOLLOW,
};

export default function BlogNotFound() {
  return (
    <div className="lrx">
      <div className="lrx__stage lrx__stage--css">
        <div className="lrx__fallback lrx__fallback--solo">
          <CarStageScene size="lg" caption="This story left the garage" />
        </div>
        <div className="lrx__vignette" aria-hidden="true" />
      </div>
      <div className="lrx__panel">
        <p className="lrx__eyebrow">Blog</p>
        <h1 className="lrx__title">This article is offline</h1>
        <p className="lrx__blurb">
          The guide you opened may have moved. Browse the latest fitment tips and install notes
          instead.
        </p>
        <div className="lrx__body">
          <div className="lrx__links">
            <Link href="/blogs" className="lrx__primary">
              Back to blog
            </Link>
            <Link href="/shop">Shop accessories</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
