import Link from "next/link";
import { LostRoadStage } from "@/components/store/LostRoadStage";
import { ROBOTS_NOINDEX_FOLLOW } from "@/lib/seo/robotsMeta";

export const metadata = {
  title: "Article unavailable | CrazzyCars.pk",
  robots: ROBOTS_NOINDEX_FOLLOW,
};

export default function BlogNotFound() {
  return (
    <div className="lrx">
      <LostRoadStage caption="Drag to look · Tap the car to hop" />
      <div className="lrx__panel">
        <p className="lrx__eyebrow">Blog</p>
        <h1 className="lrx__title">This article is offline</h1>
        <p className="lrx__blurb">
          The guide you opened may have moved. Play with the night drive, then jump back to fresh
          fitment tips.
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
