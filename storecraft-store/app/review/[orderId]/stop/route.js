/**
 * "Don't ask me for reviews again" from the review email.
 * GET shows a button; only pressing it (POST) counts, because mail scanners open every link.
 */
import mongoose from "mongoose";
import { dbConnect } from "@/lib/db";
import Order from "@/lib/models/Order.model";
import { verifyReviewRequestToken } from "@/lib/reviewRequestToken";

export const dynamic = "force-dynamic";

function page(title, inner, status = 200) {
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${title} | CrazzyCars.pk</title></head>
<body style="margin:0;background:#f6f6f6;font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#111;">
<main style="max-width:460px;margin:12vh auto 0;padding:28px 24px;background:#fff;border:1px solid #e5e5e5;border-radius:12px;">
<h1 style="margin:0 0 10px;font-size:21px;">${title}</h1>${inner}
<p style="margin:20px 0 0;"><a href="/" style="color:#C41E1E;font-weight:600;">Back to CrazzyCars.pk</a></p></main></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }
  );
}

async function check(request, params) {
  const { orderId } = await params;
  const id = String(orderId || "").trim();
  const token = String(new URL(request.url).searchParams.get("t") || "").trim();
  const ok = mongoose.Types.ObjectId.isValid(id) && verifyReviewRequestToken(token, id).ok;
  return ok ? id : "";
}

const expired = () =>
  page("This link has expired", `<p style="margin:0;color:#444;line-height:1.6;">We only send one request and one reminder for each order, so you will not get more about this one.</p>`, 400);

export async function GET(request, { params }) {
  if (!(await check(request, params))) return expired();
  return page(
    "Stop review emails?",
    `<p style="margin:0 0 18px;color:#444;line-height:1.6;">We will not email you for reviews again. You will still get emails about your orders.</p>
<form method="post"><button type="submit" style="padding:12px 22px;border:0;border-radius:8px;background:#111;color:#fff;font-size:15px;font-weight:700;cursor:pointer;">Yes, stop them</button></form>`
  );
}

export async function POST(request, { params }) {
  const id = await check(request, params);
  if (!id) return expired();
  await dbConnect();
  await Order.updateOne({ _id: id }, { $set: { "reviewRequest.optedOutAt": new Date() } }, { timestamps: false });
  return page("Done", `<p style="margin:0;color:#444;line-height:1.6;">We will not ask you for reviews again.</p>`);
}
