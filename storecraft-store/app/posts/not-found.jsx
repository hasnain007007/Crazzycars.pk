import Link from "next/link";
import { LostRoadStage } from "@/components/store/LostRoadStage";
import { ROBOTS_NOINDEX_FOLLOW } from "@/lib/seo/robotsMeta";

export const metadata = {
  title: "Post unavailable | CrazzyCars.pk",
  robots: ROBOTS_NOINDEX_FOLLOW,
};

export default function PostNotFound() {
  return (
    <div className="lrx">
      <LostRoadStage caption="Drag to look · Tap the car to hop" />
      <div className="lrx__panel">
        <p className="lrx__eyebrow">Post</p>
        <h1 className="lrx__title">This post is unavailable</h1>
        <p className="lrx__blurb">
          It may have been updated or removed. Enjoy the drive, then head back to guides or the shop.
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
