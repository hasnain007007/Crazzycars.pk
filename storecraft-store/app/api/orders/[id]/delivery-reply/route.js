/**
 * Delivery reply link in the WhatsApp message: crazzycars.pk/api/orders/{id}/delivery-reply?t=…
 * The page lives in the admin app (it signs the links and changes the order), so this passes the
 * request on and shows the answer here. Customers never see the admin address.
 * GET only shows the choices; POST (a button) saves the answer.
 */
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const DEFAULT_ADMIN = "https://admin.crazzycars.pk";
const ID_RE = /^[a-f0-9]{24}$/i;
const TOKEN_RE = /^[A-Za-z0-9_-]{20,400}$/;
const MAX_FORM_BYTES = 4000;

function adminOrigin(request) {
  const override = process.env.ADMIN_ORIGIN; // set only when testing on one machine
  const configured = process.env.NEXT_PUBLIC_ADMIN_URL || "";
  try {
    const admin = new URL(override || (configured.startsWith("https://") ? configured : DEFAULT_ADMIN));
    const self = String(request.headers.get("x-forwarded-host") || request.headers.get("host") || "");
    return admin.host === self.split(",")[0].trim() ? DEFAULT_ADMIN : admin.origin;
  } catch {
    return DEFAULT_ADMIN;
  }
}

function plain(text, status) {
  return new NextResponse(text, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

async function forward(request, { params }, method) {
  const { id } = await params;
  const token = String(new URL(request.url).searchParams.get("t") || "");
  if (!ID_RE.test(String(id)) || !TOKEN_RE.test(token)) {
    return plain("This link is not complete. Please open it again from the WhatsApp message, or reply there.", 400);
  }

  let body;
  if (method === "POST") {
    body = await request.text().catch(() => "");
    if (body.length > MAX_FORM_BYTES) return plain("That answer is too long. Please reply on WhatsApp.", 413);
  }

  const target = `${adminOrigin(request)}/api/orders/${id}/delivery-reply?${new URLSearchParams({ t: token })}`;
  try {
    const res = await fetch(target, {
      method,
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(12000),
      ...(method === "POST"
        ? { body, headers: { "Content-Type": "application/x-www-form-urlencoded" } }
        : {}),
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
    console.error("[delivery-reply] unexpected answer from admin:", res.status, type);
  } catch (err) {
    console.error("[delivery-reply] admin not reachable:", err?.message || err);
  }
  return plain("Sorry, we could not open this right now. Please reply to our WhatsApp message.", 502);
}

export function GET(request, context) {
  return forward(request, context, "GET");
}

export function POST(request, context) {
  return forward(request, context, "POST");
}
