import { ROBOTS_NOINDEX_NOFOLLOW } from "@/lib/seo/robotsMeta";

/** Dedicated cart page — noindex (transactional). Do not redirect to /shop. */
export const metadata = {
  robots: ROBOTS_NOINDEX_NOFOLLOW,
  title: "Your cart | CrazzyCars.pk",
};

export default function CartLayout({ children }) {
  return children;
}
