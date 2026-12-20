/**
 * Yes / No links in the WhatsApp order message: crazzycars.pk/api/orders/{id}/wa-action.
 * The page itself lives in the admin app (it signs the links and changes the order), so this
 * passes the request on and shows the answer here. Customers never see the admin address.
 * GET only shows the question; POST (the button) changes the order.
 */
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const DEFAULT_ADMIN = "https://admin.crazzycars.pk";
const ID_RE = /^[a-f0-9]{24}$/i;
const TOKEN_RE = /^[A-Za-z0-9_-]{20,400}$/;

function adminOrigin(request) {
  const override = process.env.ADMIN_ORIGIN; // set only when testing on one machine
  const configured = process.env.NEXT_PUBLIC_ADMIN_URL || "";
  try {
    const admin = new URL(override || (configured.startsWith("https://") ? configured : DEFAULT_ADMIN));
    // Never point back at this site: that would loop.
    const self = String(request.headers.get("x-forwarded-host") || request.headers.get("host") || "");
    return admin.host === self.split(",")[0].trim() ? DEFAULT_ADMIN : admin.origin;
  } catch {
    return DEFAULT_ADMIN;
  }
}

async function forward(request, { params }, method) {
  const { id } = await params;
  const search = new URL(request.url).searchParams;
  const action = String(search.get("action") || "").toLowerCase();
  const token = String(search.get("t") || "");
  if (!ID_RE.test(String(id)) || !["confirm", "cancel"].includes(action) || !TOKEN_RE.test(token)) {
    return new NextResponse(
      "This link is not complete. Please open it again from the WhatsApp message, or reply CONFIRM or CANCEL there.",
      { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } }
    );
  }

  const target = `${adminOrigin(request)}/api/orders/${id}/wa-action?${new URLSearchParams({ action, t: token })}`;
  try {
    const res = await fetch(target, {
      method,
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(12000),
    });
    const type = res.headers.get("content-type") || "";
    if (type.includes("text/html")) {
      return new NextResponse(await res.text(), {
        status: res.status,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex, nofollow",
          "Referrer-Policy": "no-referrer",
        },
      });
    }
    console.error("[wa-action] unexpected answer from admin:", res.status, type);
  } catch (err) {
    console.error("[wa-action] admin not reachable:", err?.message || err);
  }
  // Last resort: send the customer's browser there. 307 keeps the button press a button press.
  return NextResponse.redirect(target, 307);
}

export function GET(request, context) {
  return forward(request, context, "GET");
}

export function POST(request, context) {
  return forward(request, context, "POST");
}
