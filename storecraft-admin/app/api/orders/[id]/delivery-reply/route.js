/**
 * Customer's reply when a delivery failed or the parcel is going back.
 * Customers open crazzycars.pk/api/orders/{id}/delivery-reply?t=…; the store passes it on here.
 * GET shows the choices only (safe for link previews). POST saves the answer on the order.
 * Plain HTML forms, no scripts.
 */
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { dbConnect } from "@/lib/db";
import Order from "@/lib/models/Order.model";
import { verifyDeliveryReplyToken } from "@/lib/deliveryReplyLink";
import {
  NOT_WANTED_REASONS,
  REPLY_CHOICES,
  WHEN_CHOICES,
  codAmountDue,
  issueLabel,
  replySummary,
} from "@/lib/deliveryIssue";
import { getStorefrontBaseUrl } from "@/lib/storefrontUrl";

export const dynamic = "force-dynamic";

const SHOP_PHONE = "0328 4010007";
const SHOP_WA = "923284010007";
const MAX_REPLIES = 8;

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const rupees = (n) => `Rs. ${Math.round(Number(n) || 0).toLocaleString("en-PK")}`;

function page({ title, body = "", forms = "", ok = false }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${esc(title)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #f6f7f9; color: #111827; margin: 0; padding: 16px; }
    .card { max-width: 460px; margin: 24px auto; background: #fff; border: 1px solid #e5e7eb; border-radius: 14px; padding: 22px; }
    h1 { font-size: 1.2rem; margin: 0 0 8px; color: ${ok ? "#15803d" : "#111827"}; }
    p { margin: 0 0 10px; line-height: 1.5; color: #4b5563; font-size: 15px; }
    .muted { color: #6b7280; font-size: 13px; }
    form { border-top: 1px solid #eef0f3; padding-top: 16px; margin-top: 16px; }
    h2 { font-size: 15px; margin: 0 0 10px; }
    label { display: block; font-size: 14px; color: #374151; margin: 8px 0 4px; }
    select, input, textarea { width: 100%; box-sizing: border-box; border: 1px solid #d1d5db; border-radius: 9px; padding: 10px; font: inherit; font-size: 15px; background: #fff; }
    textarea { min-height: 70px; }
    button { appearance: none; border: 0; border-radius: 10px; padding: 12px 16px; font-weight: 700; font-size: 15px; cursor: pointer; margin-top: 12px; width: 100%; }
    .go { background: #15803d; color: #fff; }
    .alt { background: #1f2937; color: #fff; }
    .no { background: #f3f4f6; color: #374151; border: 1px solid #e5e7eb; }
    a { color: #1d6fb8; font-weight: 600; }
  </style>
</head>
<body>
  <div class="card">
    <h1>${esc(title)}</h1>
    ${body}
    ${forms}
  </div>
</body>
</html>`;
}

function respond(html, status = 200) {
  return new NextResponse(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
    },
  });
}

const helpLine = `<p class="muted">You can also WhatsApp or call us on <a href="https://wa.me/${SHOP_WA}">${SHOP_PHONE}</a>.</p>`;

async function open(request, params) {
  const { id } = await params;
  const token = String(new URL(request.url).searchParams.get("t") || "");
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return { error: respond(page({ title: "This link is not complete", body: `<p>Please open it again from our WhatsApp message.</p>${helpLine}` }), 400) };
  }
  const v = verifyDeliveryReplyToken(token, id);
  if (!v.ok) {
    const expired = /expired/i.test(v.error);
    return {
      error: respond(
        page({
          title: expired ? "This link has expired" : "This link is not valid",
          body: `<p>${expired ? "Reply links work for 7 days." : ""} Please reply to our WhatsApp message instead.</p>${helpLine}`,
        }),
        403
      ),
    };
  }
  await dbConnect();
  const order = await Order.findById(id);
  if (!order) return { error: respond(page({ title: "Order not found", body: helpLine }), 404) };
  return { order, token };
}

function closedPage(order) {
  const status = String(order.orderStatus || "").toLowerCase();
  if (status === "delivered") {
    return page({ title: "Your order was delivered", body: `<p>Order <strong>${esc(order.orderNumber)}</strong> has been delivered. Thank you for shopping with CrazzyCars.pk!</p>`, ok: true });
  }
  if (status === "cancelled" || status === "refunded") {
    return page({ title: "This order is closed", body: `<p>Order <strong>${esc(order.orderNumber)}</strong> is ${esc(status)}.</p>${helpLine}` });
  }
  return "";
}

function optionList(map, selected = "") {
  return Object.entries(map)
    .map(([k, v]) => `<option value="${esc(k)}"${k === selected ? " selected" : ""}>${esc(v)}</option>`)
    .join("");
}

export async function GET(request, { params }) {
  try {
    const opened = await open(request, params);
    if (opened.error) return opened.error;
    const { order, token } = opened;
    const closed = closedPage(order);
    if (closed) return respond(closed);

    const issue = order.deliveryIssue || {};
    const action = `?t=${encodeURIComponent(token)}`;
    const items = (order.items || []).slice(0, 6).map((i) => `${Number(i.quantity) || 1} × ${esc(i.name)}`).join("<br />");
    const due = codAmountDue(order);
    const prior = issue.customerReply?.choice
      ? `<p class="muted">Your last answer: ${esc(replySummary(issue.customerReply))}. You can change it below.</p>`
      : "";
    const phone = String(order.shippingAddress?.phone || order.customer?.phone || "");
    const address = [order.shippingAddress?.address || order.shippingAddress?.line1, order.shippingAddress?.city].filter(Boolean).join(", ");

    const body = `
      <p>Order <strong>${esc(order.orderNumber)}</strong>${issue.type ? ` · ${esc(issueLabel(issue))}` : ""}</p>
      <p class="muted">${items}${due > 0 ? `<br />Pay on delivery: <strong>${rupees(due)}</strong>` : ""}</p>
      ${prior}
      <p>Please choose one. Nothing changes until you press a button.</p>`;

    const forms = `
      <form method="POST" action="${action}">
        <input type="hidden" name="choice" value="will_receive" />
        <h2>I will receive it</h2>
        <label for="when">When is good for you?</label>
        <select id="when" name="when">${optionList(WHEN_CHOICES, "tomorrow")}</select>
        <label for="note1">Best time or anything for the rider (optional)</label>
        <input id="note1" name="note" maxlength="200" placeholder="e.g. after 5 pm, call before coming" />
        <button class="go" type="submit">Yes, please deliver it</button>
      </form>
      <form method="POST" action="${action}">
        <input type="hidden" name="choice" value="change_details" />
        <h2>Change my address or phone</h2>
        <label for="addr">Full address with a nearby landmark</label>
        <textarea id="addr" name="address" maxlength="300" placeholder="${esc(address)}"></textarea>
        <label for="ph">Phone number the rider can call</label>
        <input id="ph" name="phone" inputmode="tel" maxlength="20" placeholder="${esc(phone)}" />
        <button class="alt" type="submit">Send new details</button>
      </form>
      <form method="POST" action="${action}">
        <input type="hidden" name="choice" value="not_wanted" />
        <h2>I don't want it any more</h2>
        <label for="reason">Please tell us why, so we can do better</label>
        <select id="reason" name="reason">${optionList(NOT_WANTED_REASONS, "")}</select>
        <label for="note3">Anything else (optional)</label>
        <input id="note3" name="note" maxlength="200" />
        <button class="no" type="submit">Send my answer</button>
      </form>
      ${helpLine}`;
    return respond(page({ title: "Your delivery", body, forms }));
  } catch (err) {
    console.error("[delivery-reply] GET", err);
    return respond(page({ title: "Something went wrong", body: helpLine }), 500);
  }
}

const clip = (v, n) => String(v ?? "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n);

export async function POST(request, { params }) {
  try {
    const opened = await open(request, params);
    if (opened.error) return opened.error;
    const { order } = opened;
    const closed = closedPage(order);
    if (closed) return respond(closed);

    const form = await request.formData().catch(() => null);
    const choice = clip(form?.get("choice"), 30);
    if (!REPLY_CHOICES[choice]) {
      return respond(page({ title: "Please choose an option", body: `<p>Go back and press one of the buttons.</p>${helpLine}` }), 400);
    }
    const issue = order.deliveryIssue && typeof order.deliveryIssue === "object" ? { ...order.deliveryIssue } : { open: true, type: "", detectedAt: new Date() };
    const replies = Number(issue.replyCount) || 0;
    if (replies >= MAX_REPLIES) {
      return respond(page({ title: "We have your answers", body: `<p>Please message us for any more changes.</p>${helpLine}` }), 429);
    }

    const reply = { choice, at: new Date() };
    if (choice === "will_receive") {
      const when = clip(form.get("when"), 20);
      if (WHEN_CHOICES[when]) reply.when = when;
    }
    if (choice === "change_details") {
      reply.address = clip(form.get("address"), 300);
      reply.phone = clip(form.get("phone"), 20).replace(/[^\d+ -]/g, "");
      if (!reply.address && !reply.phone) {
        return respond(page({ title: "Please add the new details", body: `<p>Go back and type your new address or phone number.</p>${helpLine}` }), 400);
      }
    }
    if (choice === "not_wanted") {
      const reason = clip(form.get("reason"), 30);
      if (NOT_WANTED_REASONS[reason]) reply.reason = reason;
    }
    const note = clip(form.get("note"), 200);
    if (note) reply.note = note;

    issue.customerReply = reply;
    issue.replyCount = replies + 1;
    issue.open = true; // staff need to act on the answer
    issue.needsReview = true;
    order.deliveryIssue = issue;
    order.markModified("deliveryIssue");

    const summary = replySummary(reply) + (reply.address ? ` · new address: ${reply.address}` : "");
    if (!Array.isArray(order.timeline)) order.timeline = [];
    order.timeline.push({
      status: order.orderStatus,
      title: "Customer replied about delivery",
      description: summary.slice(0, 400),
      timestamp: new Date(),
      by: "customer-link",
    });
    order.markModified("timeline");
    // Only the answer changed; an old order with a gap elsewhere must not block saving it.
    await order.save({ validateModifiedOnly: true });

    const shop = `<a href="${esc(getStorefrontBaseUrl())}">Go to CrazzyCars.pk</a>`;
    const done =
      choice === "will_receive"
        ? { title: "Thank you, we'll send it again", body: `<p>We will ask the courier to deliver order <strong>${esc(order.orderNumber)}</strong> again${reply.when ? ` (${esc(WHEN_CHOICES[reply.when].toLowerCase())})` : ""}. Please keep your phone on.</p>${codAmountDue(order) > 0 ? `<p>Please keep <strong>${rupees(codAmountDue(order))}</strong> ready.</p>` : ""}` }
        : choice === "change_details"
          ? { title: "Thank you, details received", body: "<p>We will pass your new details to the courier and send the parcel again.</p>" }
          : { title: "Thank you for telling us", body: `<p>We have noted your answer for order <strong>${esc(order.orderNumber)}</strong>. ${shop}</p>` };
    return respond(page({ ...done, ok: true, body: `${done.body}${helpLine}` }));
  } catch (err) {
    console.error("[delivery-reply] POST", err);
    return respond(page({ title: "Something went wrong", body: `<p>Your answer was not saved.</p>${helpLine}` }), 500);
  }
}
