/**
 * Browser-notification reminders for a cart.
 *   GET    → { enabled, publicKey }            (the key the browser subscribes with)
 *   POST   { sessionId, subscription }         save the subscription on this browser's cart
 *   DELETE { sessionId }                       stop reminders for this cart
 */
import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import CartSession from "@/lib/models/CartSession.model";
import Settings, { SETTINGS_SINGLETON_KEY } from "@/lib/models/Settings.model";
import { cleanSubscription, vapidKeys } from "@/lib/webPush";

export const dynamic = "force-dynamic";

const SESSION_RE = /^[a-zA-Z0-9_-]{8,80}$/;

async function pushSwitchedOn() {
  const doc = await Settings.findOne({ singletonKey: SETTINGS_SINGLETON_KEY }).select("abandonedCart").lean();
  return doc?.abandonedCart?.enabled !== false && doc?.abandonedCart?.pushEnabled !== false;
}

export async function GET() {
  try {
    const keys = vapidKeys();
    if (!keys) return NextResponse.json({ success: true, enabled: false });
    await dbConnect();
    const enabled = await pushSwitchedOn();
    return NextResponse.json(
      { success: true, enabled, publicKey: enabled ? keys.publicKey : "" },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
    );
  } catch {
    return NextResponse.json({ success: true, enabled: false });
  }
}

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const sessionId = String(body.sessionId || "").trim();
    if (!SESSION_RE.test(sessionId)) {
      return NextResponse.json({ success: false, error: "Invalid session." }, { status: 400 });
    }
    const sub = cleanSubscription(body.subscription);
    if (!sub) {
      return NextResponse.json({ success: false, error: "Invalid subscription." }, { status: 400 });
    }
    await dbConnect();
    if (!(await pushSwitchedOn())) {
      return NextResponse.json({ success: false, error: "Reminders are off." }, { status: 409 });
    }
    // The cart may not be saved yet (sync is debounced), so create it if needed; the next
    // cart sync fills in the items.
    await CartSession.updateOne(
      { sessionId },
      {
        $set: { push: { ...sub, subscribedAt: new Date() } },
        $setOnInsert: { sessionId, status: "active", lastActivityAt: new Date() },
      },
      { upsert: true }
    );
    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json({ success: false, error: e.message || "Could not save." }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const sessionId = String(body.sessionId || "").trim();
    if (!SESSION_RE.test(sessionId)) {
      return NextResponse.json({ success: false, error: "Invalid session." }, { status: 400 });
    }
    await dbConnect();
    await CartSession.updateOne({ sessionId }, { $set: { push: { endpoint: "", p256dh: "", auth: "", subscribedAt: null } } });
    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json({ success: false, error: e.message || "Could not save." }, { status: 500 });
  }
}
