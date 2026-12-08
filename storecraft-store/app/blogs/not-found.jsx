import Link from "next/link";
import { LostRoadExperience } from "@/components/store/LostRoadExperience";
import { ROBOTS_NOINDEX_FOLLOW } from "@/lib/seo/robotsMeta";

export const metadata = {
  title: "Article unavailable | CrazzyCars.pk",
  robots: ROBOTS_NOINDEX_FOLLOW,
};

export default function BlogNotFound() {
  return (
    <LostRoadExperience
      eyebrow="Blog"
      title="This article is offline"
      blurb="The guide you opened may have moved. Play with the night drive above, then jump back to fresh fitment tips."
      caption="Drag to look · Tap the car to hop"
    >
      <div className="lrx__links">
        <Link href="/blogs" className="lrx__primary">
          Back to blog
        </Link>
        <Link href="/shop">Shop accessories</Link>
      </div>
    </LostRoadExperience>
  );
}
