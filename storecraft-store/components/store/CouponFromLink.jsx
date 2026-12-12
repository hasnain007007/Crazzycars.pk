"use client";

import { useEffect } from "react";
import { writePendingCoupon } from "@/lib/pendingCoupon";
import { couponFromSearch } from "@/lib/couponLink";

/**
 * Share links like crazzycars.pk/?coupon=EID10 — remember the code for this tab so the cart
 * and checkout apply it, then tidy the address bar.
 */
export default function CouponFromLink() {
  useEffect(() => {
    const code = couponFromSearch(window.location.search);
    if (!code) return;
    writePendingCoupon(code);
    const url = new URL(window.location.href);
    url.searchParams.delete("coupon");
    url.searchParams.delete("discount");
    window.history.replaceState(window.history.state, "", url);
    import("react-hot-toast").then(({ default: toast }) => {
      toast.success(`Code ${code} will be applied at checkout`, { duration: 5000 });
    });
  }, []);
  return null;
}
