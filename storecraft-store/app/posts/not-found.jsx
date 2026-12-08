import Link from "next/link";
import { LostRoadExperience } from "@/components/store/LostRoadExperience";
import { ROBOTS_NOINDEX_FOLLOW } from "@/lib/seo/robotsMeta";

export const metadata = {
  title: "Post unavailable | CrazzyCars.pk",
  robots: ROBOTS_NOINDEX_FOLLOW,
};

export default function PostNotFound() {
  return (
    <LostRoadExperience
      eyebrow="Post"
      title="This post is unavailable"
      blurb="It may have been updated or removed. Enjoy the 3D drive, then head back to guides or the shop."
      caption="Drag to look · Tap the car to hop"
    >
      <div className="lrx__links">
        <Link href="/blogs" className="lrx__primary">
          Browse guides
        </Link>
        <Link href="/">Home</Link>
      </div>
    </LostRoadExperience>
  );
}
