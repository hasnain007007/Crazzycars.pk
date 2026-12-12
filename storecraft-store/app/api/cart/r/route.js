/**
 * GET /api/cart/r?t=<recoveryToken>&c=push|email|whatsapp&n=<step>
 * Every cart reminder links here: we note the click (for the admin funnel), then send the
 * shopper to checkout with their cart restored.
 */
import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import CartSession from "@/lib/models/CartSession.model";
import { storefrontBaseUrl } from "@/lib/abandonedCart";

export const dynamic = "force-dynamic";

const CHANNELS = new Set(["push", "email", "whatsapp"]);

export async function GET(request) {
  const sp = request.nextUrl.searchParams;
  const token = String(sp.get("t") || "").trim();
  const channel = CHANNELS.has(sp.get("c")) ? sp.get("c") : "";
  const step = Math.max(1, Math.min(9, parseInt(sp.get("n") || "1", 10) || 1));
  const base = storefrontBaseUrl();

  if (!/^[a-f0-9]{32,64}$/.test(token)) {
    return NextResponse.redirect(`${base}/cart`, 302);
  }

  if (channel) {
    try {
      await dbConnect();
      const now = new Date();
      await CartSession.updateOne(
        { recoveryToken: token },
        {
          $set: { lastClickAt: now, lastClickChannel: channel },
          $push: { reminders: { $each: [{ channel, status: "clicked", sentAt: now, note: `step ${step}` }], $slice: -100 } },
        }
      );
    } catch {
      /* the shopper still gets their cart */
    }
  }

  const q = new URLSearchParams({ recover: token });
  if (channel) {
    q.set("utm_source", channel === "push" ? "notification" : channel);
    q.set("utm_medium", "cart_reminder");
  }
  return NextResponse.redirect(`${base}/checkout?${q}`, 302);
}
