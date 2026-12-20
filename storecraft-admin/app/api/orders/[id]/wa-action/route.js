/**
 * WhatsApp confirm/cancel links.
 * Customers open these on crazzycars.pk; the store passes them on to this route.
 * GET = question page only (no DB change) — safe for link previews/crawlers.
 * POST = apply the status change after the human taps Confirm.
 */
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { dbConnect } from "@/lib/db";
import Order from "@/lib/models/Order.model";
import { verifyWaActionToken } from "@/lib/waActionToken";
import { ORDER_STATUS_TIMELINE_TITLES } from "@/lib/orderStatusTimeline";
import { customerActionRule, statusAfterConfirm } from "@/lib/waActionRules";
import { applyCancelStock } from "@/lib/orderStock";
import { isCodAdvanceUnpaid } from "@/lib/codAdvanceGate";
import { getStorefrontBaseUrl } from "@/lib/storefrontUrl";

function escapeHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function htmlPage({ title, body, ok, formHtml = "" }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #f8fafc; color: #0f172a; margin: 0; padding: 24px; }
    .card { max-width: 420px; margin: 40px auto; background: #fff; border-radius: 16px; padding: 24px; box-shadow: 0 1px 3px rgba(0,0,0,.08); }
    h1 { font-size: 1.25rem; margin: 0 0 8px; color: ${ok ? "#15803d" : "#0f172a"}; }
    p { margin: 0; line-height: 1.5; color: #475569; }
    a { display: inline-block; margin-top: 16px; color: #1d6fb8; font-weight: 600; }
    .actions { display: flex; gap: 10px; margin-top: 20px; flex-wrap: wrap; }
    button, .btn {
      appearance: none; border: 0; border-radius: 10px; padding: 12px 16px;
      font-weight: 700; font-size: 14px; cursor: pointer; text-decoration: none;
    }
    .btn-primary { background: #15803d; color: #fff; }
    .btn-danger { background: #b91c1c; color: #fff; }
    .btn-muted { background: #e2e8f0; color: #334155; }
  </style>
</head>
<body>
  <div class="card">
    <h1>${escapeHtml(title)}</h1>
    <p>${body}</p>
    ${formHtml}
  </div>
</body>
</html>`;
}

const REPLY_HELP = "Please reply to our WhatsApp message and we will help you.";

function respond(page, status = 200) {
  return new NextResponse(htmlPage(page), {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
    },
  });
}

const rupees = (n) => `Rs. ${Math.round(Number(n) || 0).toLocaleString("en-PK")}`;

function shopLink() {
  return `<a href="${escapeHtml(getStorefrontBaseUrl())}">Go to CrazzyCars</a>`;
}

/** Checks the link and loads its order. Returns { page, status } when the link cannot be used. */
async function openAction(request, params) {
  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const action = String(searchParams.get("action") || "").toLowerCase();
  const token = String(searchParams.get("t") || "");

  if (!mongoose.Types.ObjectId.isValid(id) || !["confirm", "cancel"].includes(action)) {
    return {
      status: 400,
      page: { title: "This link is not complete", body: `Please open it again from the WhatsApp message. ${REPLY_HELP}` },
    };
  }
  const verified = verifyWaActionToken(token, id, action);
  if (!verified.ok) {
    return {
      status: 403,
      page: /expired/i.test(verified.error)
        ? { title: "This link has expired", body: `Links work for 48 hours. Please reply ${action.toUpperCase()} to our WhatsApp message instead.` }
        : { title: "This link is not valid", body: REPLY_HELP },
    };
  }
  await dbConnect();
  const order = await Order.findById(id);
  if (!order) {
    return { status: 404, page: { title: "Order not found", body: REPLY_HELP } };
  }
  return { order, action, token };
}

function advanceNote(order) {
  if (!isCodAdvanceUnpaid(order)) return "";
  const amount = Number(order.payment?.advanceRequired) || 0;
  return `<br /><br />Please also send the booking advance of <strong>${rupees(amount)}</strong>. It is taken off your total.<br /><a href="${escapeHtml(getStorefrontBaseUrl())}/advance-payment">See account details</a>`;
}

/** Page for an order that cannot be changed any more, or already was. */
function settledPage(order, action, rule) {
  const num = `<strong>${escapeHtml(order.orderNumber)}</strong>`;
  if (rule.result === "already") {
    return action === "confirm"
      ? { title: "Already confirmed", body: `Your order ${num} is confirmed. Thank you!${advanceNote(order)}`, ok: true }
      : { title: "Already cancelled", body: `Your order ${num} is cancelled. ${shopLink()}`, ok: true };
  }
  return rule.reason === "cancelled"
    ? { title: "This order was cancelled", body: `Order ${num} is cancelled, so it cannot be confirmed here. ${REPLY_HELP}` }
    : { title: "Your order is already being prepared", body: `Order ${num} can no longer be cancelled here. ${REPLY_HELP}` };
}

/** GET: ask only — never change the order (WhatsApp/Facebook link previews use GET). */
export async function GET(request, { params }) {
  try {
    const opened = await openAction(request, params);
    if (opened.page) return respond(opened.page, opened.status);
    const { order, action, token } = opened;
    const rule = customerActionRule(order, action);
    if (rule.result !== "apply") return respond(settledPage(order, action, rule));

    const isConfirm = action === "confirm";
    const items = (order.items || [])
      .slice(0, 8)
      .map((i) => `${Number(i.quantity) || 1} × ${escapeHtml(i.name)}`)
      .join("<br />");
    return respond({
      title: isConfirm ? "Confirm your order?" : "Cancel your order?",
      body: `Order <strong>${escapeHtml(order.orderNumber)}</strong><br />${items}<br />Total: <strong>${rupees(order.pricing?.total ?? order.total)}</strong>`,
      ok: isConfirm,
      formHtml: `
      <form method="POST" action="?action=${encodeURIComponent(action)}&amp;t=${encodeURIComponent(token)}" class="actions">
        <button type="submit" class="${isConfirm ? "btn-primary" : "btn-danger"}">
          ${isConfirm ? "Yes, confirm my order" : "Yes, cancel my order"}
        </button>
      </form>
      <p style="margin-top:16px;font-size:13px">Nothing changes until you press the button.</p>`,
    });
  } catch (error) {
    console.error("[wa-action] GET", error);
    return respond({ title: "Something went wrong", body: REPLY_HELP }, 500);
  }
}

/** POST: the customer pressed the button. */
export async function POST(request, { params }) {
  try {
    const opened = await openAction(request, params);
    if (opened.page) return respond(opened.page, opened.status);
    const { order, action } = opened;
    const rule = customerActionRule(order, action);
    if (rule.result !== "apply") return respond(settledPage(order, action, rule));

    const isConfirm = action === "confirm";
    const nextStatus = isConfirm ? statusAfterConfirm(order) : "cancelled";
    const prevStatus = order.orderStatus;
    order.codConfirmed = isConfirm;
    order.orderStatus = nextStatus;
    await applyCancelStock(order, prevStatus, nextStatus);

    const note = isConfirm ? "Confirmed" : "Cancelled";
    if (!Array.isArray(order.statusHistory)) order.statusHistory = [];
    order.statusHistory.push({
      status: nextStatus,
      changedBy: "WhatsApp action link",
      changedAt: new Date(),
      note: `${note} by the customer with the WhatsApp link`,
    });
    if (!Array.isArray(order.timeline)) order.timeline = [];
    order.timeline.push({
      status: nextStatus,
      title: isConfirm ? "Customer confirmed" : ORDER_STATUS_TIMELINE_TITLES.cancelled.title,
      description: `${note} by the customer with the WhatsApp link`,
      timestamp: new Date(),
      by: "whatsapp-link",
    });
    order.markModified("timeline");
    await order.save();

    const num = `<strong>${escapeHtml(order.orderNumber)}</strong>`;
    return respond(
      isConfirm
        ? { title: "Order confirmed", body: `Thank you! Your order ${num} is confirmed.${advanceNote(order)}`, ok: true }
        : { title: "Order cancelled", body: `Your order ${num} is cancelled. ${shopLink()}`, ok: true }
    );
  } catch (error) {
    console.error("[wa-action] POST", error);
    return respond({ title: "Something went wrong", body: `Your answer was not saved. ${REPLY_HELP}` }, 500);
  }
}
