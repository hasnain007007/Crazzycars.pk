/**
 * Order journey: the order's real path through the shop, with dates, and the one thing to do next.
 *
 *   Placed → Confirmed → (Booking advance, only when the order needs one) → Sent to courier
 *          → Delivered / Returned → Payment received → Review asked
 *   An unpaid advance is shown as "Skipped" once the parcel is with the courier, so the journey moves on.
 *
 * Status changes go through the same PUT /api/orders/[id] as the status card, so the advance gate,
 * stock and customer emails all behave exactly as before.
 */
"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { isCodAdvanceUnpaid } from "@/lib/codAdvanceGate";
import { advanceSkipped } from "@/lib/advancePaymentBadge";
import { formatAdminPrice } from "@/lib/currency";
import { isCodPaymentMethod } from "@/lib/pakistaniPaymentMethods";
import { orderMoney } from "@/lib/orderMoney";
import { getCustomerOrderPhone, openWhatsAppWithOptionalImage } from "./OrderWhatsAppButton";

const STUCK_DAYS = 10;
const RANK = { pending: 0, confirmed: 1, processing: 1, packed: 1, shipped: 2, delivered: 3, returned: 3 };

function when(d) {
  if (!d) return "";
  const t = new Date(d);
  if (Number.isNaN(t.getTime())) return "";
  return t.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

/** Latest time the order entered `status`, from the status history or the older timeline log. */
function enteredAt(order, ...statuses) {
  const hit = (list, key, at) =>
    (Array.isArray(list) ? list : [])
      .filter((h) => statuses.includes(String(h?.[key] || "").toLowerCase()))
      .map((h) => h[at])
      .filter(Boolean)
      .sort()
      .pop();
  return hit(order?.statusHistory, "status", "changedAt") || hit(order?.timeline, "status", "timestamp") || null;
}

function firstName(order) {
  const n = String(order?.customer?.firstName || order?.customer?.name || order?.shippingAddress?.name || "").trim();
  return n.split(/\s+/)[0] || "the customer";
}

const rupees = (n) => formatAdminPrice(Math.round(Number(n) || 0));

/** Pure: turn an order into journey steps + the current step key. */
export function buildJourney(order) {
  const s = String(order?.orderStatus || "pending").toLowerCase();
  const rank = RANK[s] ?? 0;
  const tracking = order?.trackingNumber || order?.tracking?.number || "";
  const courier = order?.courier || order?.tracking?.carrier || "";
  const cod = isCodPaymentMethod(order?.paymentMethod);
  const returned = s === "returned";
  const voided = s === "cancelled" || s === "refunded";
  const advance = Math.max(0, Number(order?.payment?.advanceRequired) || 0);
  const money = orderMoney(order);
  const paidStatus = String(order?.paymentStatus || "").toLowerCase();

  const steps = [
    {
      key: "placed",
      label: "Placed",
      done: true,
      at: order?.createdAt,
      note: [money.items ? `${money.items} item${money.items === 1 ? "" : "s"}` : "", money.total ? rupees(money.total) : ""]
        .filter(Boolean)
        .join(" · "),
    },
  ];

  steps.push({
    key: "confirmed",
    label: "Confirmed",
    done: Boolean(order?.codConfirmed) || rank >= 1,
    at: enteredAt(order, "confirmed"),
    note: order?.codConfirmed ? "Customer said yes on WhatsApp" : rank >= 1 ? "Confirmed by us" : "",
  });

  // Booked with the courier without the advance: that step is skipped and the journey moves on.
  const advanceUnpaid = advance > 0 && isCodAdvanceUnpaid(order);
  const advanceWaived = advanceUnpaid && advanceSkipped(order);
  if (advance > 0) {
    steps.push({
      key: "advance",
      label: "Booking advance",
      done: !advanceUnpaid,
      skipped: advanceWaived,
      passed: advanceWaived,
      skipText: "Skipped",
      at: order?.paymentConfirmation?.confirmedAt,
      note: advanceWaived
        ? `Sent without the ${rupees(advance)}`
        : advanceUnpaid
          ? `${rupees(advance)} due`
          : `${rupees(Math.max(advance, money.paid))} received`,
    });
  }

  steps.push({
    key: "courier",
    label: "Sent to courier",
    done: rank >= 2 || Boolean(tracking),
    at: order?.shippedAt || enteredAt(order, "shipped"),
    note: tracking ? [courier, tracking].filter(Boolean).join(" · ") : s === "packed" ? "Packed, not booked yet" : "",
    // What the courier collects at the door (nothing when already fully paid).
    note2: !voided && cod ? (money.due > 0 ? `Collects ${rupees(money.due)}` : "Nothing to collect") : "",
  });

  steps.push(
    returned
      ? { key: "outcome", label: "Returned", done: true, bad: true, at: enteredAt(order, "returned") }
      : { key: "outcome", label: "Delivered", done: s === "delivered", at: order?.deliveredAt || enteredAt(order, "delivered") }
  );

  steps.push({
    key: "paid",
    label: cod ? "Cash received" : "Payment received",
    done: paidStatus === "paid",
    skipped: returned && paidStatus !== "paid",
    at: order?.payment?.paidAt || order?.paymentConfirmation?.confirmedAt,
    note:
      paidStatus === "paid"
        ? money.fromCourier
          ? `${rupees(money.fromCourier)} from courier`
          : `${rupees(money.total)} received`
        : money.due > 0 && !voided
          ? `${rupees(money.due)} to come`
          : "",
  });

  steps.push({
    key: "review",
    label: "Review asked",
    done: Boolean(order?.reviewRequestedAt),
    skipped: returned && !order?.reviewRequestedAt,
    at: order?.reviewRequestedAt,
  });

  const current = voided ? null : steps.find((st) => !st.done && !st.skipped)?.key || null;
  return { steps, current, voided, returned, status: s, courier, tracking, cod, advance, advanceWaived, money };
}

function Dot({ step, isCurrent }) {
  if (step.bad) {
    return (
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#c4320a] text-white" aria-hidden>
        <svg width="10" height="10" viewBox="0 0 10 10"><path d="M2.5 2.5l5 5M7.5 2.5l-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
      </span>
    );
  }
  if (step.passed) {
    return (
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-400 text-white dark:bg-slate-500" aria-hidden>
        <svg width="10" height="10" viewBox="0 0 10 10"><path d="M2.5 5h5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
      </span>
    );
  }
  if (step.done) {
    return (
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900" aria-hidden>
        <svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 5.2l2 2 4-4.4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </span>
    );
  }
  if (isCurrent) {
    return (
      <span className="relative flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#257de0] bg-white dark:bg-slate-900" aria-hidden>
        <span className="h-2 w-2 rounded-full bg-[#257de0]" />
      </span>
    );
  }
  return (
    <span
      className={`h-5 w-5 rounded-full border-2 ${step.skipped ? "border-dashed" : ""} border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900`}
      aria-hidden
    />
  );
}

const btn =
  "inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold transition-colors disabled:cursor-wait disabled:opacity-60";
const btnPrimary = `${btn} bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white`;
const btnSecondary = `${btn} border border-slate-300 bg-white text-slate-800 shadow-[0_1px_0_rgba(0,0,0,0.05)] hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700`;

function scrollToId(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
  el.classList.add("ring-2", "ring-[#257de0]/50");
  setTimeout(() => el.classList.remove("ring-2", "ring-[#257de0]/50"), 1600);
}

/**
 * @param {object} props
 * @param {object} props.order
 * @param {(status:string)=>Promise<void>} props.onStatusChange
 * @param {()=>void} props.onPrintSlip
 * @param {(o:object)=>void} props.onUpdated
 */
export function OrderJourney({ order, onStatusChange, onPrintSlip, onUpdated }) {
  const j = buildJourney(order);
  const [busy, setBusy] = useState("");
  // Fixed per page view; days-with-courier doesn't need to tick.
  const [now] = useState(() => Date.now());
  const phone = getCustomerOrderPhone(order);
  const name = firstName(order);

  async function setStatus(next) {
    setBusy(next);
    try {
      await onStatusChange(next);
    } finally {
      setBusy("");
    }
  }

  async function askReview() {
    setBusy("review");
    try {
      const res = await fetch(`/api/orders/${order.id}/wa-links`, { credentials: "include" });
      const json = await res.json().catch(() => ({}));
      if (!json.success || !json.reviewMessage) {
        toast.error(json.error || "Could not make the review link.");
        return;
      }
      await openWhatsAppWithOptionalImage(phone, json.reviewMessage, []);
      await fetch(`/api/orders/${order.id}/review-requested`, { method: "POST", credentials: "include" }).catch(() => {});
      onUpdated?.({ ...order, reviewRequestedAt: new Date().toISOString() });
      toast.success("Review request opened in WhatsApp.");
    } finally {
      setBusy("");
    }
  }

  const shippedAt = order?.shippedAt ? new Date(order.shippedAt).getTime() : null;
  const daysOut = shippedAt ? Math.floor((now - shippedAt) / 86_400_000) : null;

  let next = null;
  if (j.voided) {
    next = { tone: "muted", text: `This order was ${j.status}. Nothing left to do.` };
  } else if (j.current === "confirmed") {
    next = {
      text: `Call or WhatsApp ${name} to confirm the order before booking the courier.`,
      actions: (
        <>
          {phone ? (
            <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className={btnSecondary}>
              Call {phone}
            </a>
          ) : null}
          <button type="button" className={btnPrimary} disabled={!!busy} onClick={() => setStatus("confirmed")}>
            {busy === "confirmed" ? "Saving…" : "Mark as confirmed"}
          </button>
        </>
      ),
    };
  } else if (j.current === "advance") {
    next = {
      text: `Ask ${name} for the ${formatAdminPrice(j.advance)} booking advance. The courier can't be booked until it's received.`,
      actions: (
        <button type="button" className={btnPrimary} onClick={() => scrollToId("order-payment")}>
          Record the advance
        </button>
      ),
    };
  } else if (j.current === "courier") {
    next = {
      text: "Pack the parcel and book PostEx or Leopards.",
      actions: (
        <>
          <button type="button" className={btnSecondary} onClick={onPrintSlip}>
            Print packing slip
          </button>
          <button type="button" className={btnPrimary} onClick={() => scrollToId("order-shipping")}>
            Book courier
          </button>
        </>
      ),
    };
  } else if (j.current === "outcome") {
    const late = daysOut != null && daysOut >= STUCK_DAYS;
    next = {
      tone: late ? "warn" : undefined,
      text: late
        ? `With ${j.courier || "the courier"} for ${daysOut} days. Check with them, then mark it delivered or returned.`
        : `With ${j.courier || "the courier"}${daysOut != null ? ` for ${daysOut === 0 ? "less than a day" : `${daysOut} day${daysOut === 1 ? "" : "s"}`}` : ""}. Tracking updates on its own.${
            j.advanceWaived
              ? ` Sent without the ${rupees(j.advance)} booking advance, so the courier collects the full ${rupees(j.money.due)}.`
              : j.cod && j.money.due > 0
                ? ` The courier collects ${rupees(j.money.due)} on delivery.`
                : ""
          }`,
      actions: (
        <>
          <button type="button" className={btnSecondary} onClick={() => scrollToId("order-shipping")}>
            See tracking
          </button>
          <button type="button" className={btnSecondary} disabled={!!busy} onClick={() => setStatus("returned")}>
            {busy === "returned" ? "Saving…" : "Mark returned"}
          </button>
          <button type="button" className={btnPrimary} disabled={!!busy} onClick={() => setStatus("delivered")}>
            {busy === "delivered" ? "Saving…" : "Mark delivered"}
          </button>
        </>
      ),
    };
  } else if (j.current === "paid") {
    next = {
      text: j.cod
        ? `Delivered. Mark the ${rupees(j.money.due)} cash as received once the courier pays it out.`
        : `Delivered. Record the ${rupees(j.money.due)} payment when it reaches your account.`,
      actions: (
        <button type="button" className={btnPrimary} onClick={() => scrollToId("order-payment")}>
          Record payment
        </button>
      ),
    };
  } else if (j.current === "review") {
    next = {
      text: `Delivered and paid. Ask ${name} for a review while it's fresh.`,
      actions: phone ? (
        <button type="button" className={btnPrimary} disabled={!!busy} onClick={askReview}>
          {busy === "review" ? "Opening…" : "Ask for a review"}
        </button>
      ) : null,
    };
  } else if (j.returned) {
    next = { tone: "muted", text: "The parcel came back. Check it over and put the items back in stock." };
  } else {
    next = { tone: "done", text: "All done. Nothing left on this order." };
  }

  const shown = j.steps;
  return (
    <section
      aria-label="Order journey"
      className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_0_rgba(0,0,0,0.04)] dark:border-slate-700 dark:bg-slate-900"
    >
      <ol className="m-0 flex list-none flex-col px-4 pt-4 pb-1 sm:flex-row sm:pb-3">
        {shown.map((st, i) => {
          const isCurrent = st.key === j.current;
          const nx = shown[i + 1];
          const linkDone = nx && (st.done || st.passed) && (nx.done || nx.passed || nx.key === j.current);
          return (
            <li
              key={st.key}
              className="relative flex min-w-0 gap-3 pb-3 sm:block sm:flex-1 sm:pr-3 sm:pb-0"
              aria-current={isCurrent ? "step" : undefined}
            >
              {nx ? (
                <span
                  aria-hidden
                  className={`absolute top-6 bottom-0 left-[9px] w-[2px] rounded-full sm:top-[9px] sm:right-1 sm:bottom-auto sm:left-7 sm:h-[2px] sm:w-auto ${
                    linkDone ? "bg-slate-900 dark:bg-slate-200" : "bg-slate-200 dark:bg-slate-700"
                  }`}
                />
              ) : null}
              <div className="relative z-[1] flex shrink-0 items-start">
                <Dot step={st} isCurrent={isCurrent} />
              </div>
              <div className="min-w-0 sm:mt-2">
                <p
                  className={`m-0 text-[13px] leading-5 font-semibold sm:leading-4 ${
                    st.bad
                      ? "text-[#c4320a]"
                      : st.done || isCurrent || st.passed
                        ? "text-slate-900 dark:text-white"
                        : "text-slate-400 dark:text-slate-500"
                  } ${st.skipped && !st.passed ? "line-through decoration-slate-300" : ""}`}
                >
                  {st.label}
                </p>
                {(() => {
                  const sub = st.done || st.bad ? when(st.at) || "Done" : isCurrent ? "Now" : st.skipped ? st.skipText || "Not needed" : "";
                  // Empty line keeps the row aligned on wide screens; on phones (stacked) it's just a gap.
                  return (
                    <p
                      className={`mt-0.5 mb-0 text-[11.5px] leading-4 text-slate-500 tabular-nums dark:text-slate-400 ${sub ? "" : "max-sm:hidden"}`}
                    >
                      {sub || "\u00a0"}
                    </p>
                  );
                })()}
                {[st.note, st.note2].filter(Boolean).map((line) => (
                  <p
                    key={line}
                    className="mt-0.5 mb-0 truncate text-[11.5px] leading-4 text-slate-500 tabular-nums dark:text-slate-400"
                    title={line}
                  >
                    {line}
                  </p>
                ))}
              </div>
            </li>
          );
        })}
      </ol>
      <div
        className={`flex flex-col gap-2 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
          next.tone === "warn"
            ? "border-amber-200 bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/30"
            : "border-slate-100 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40"
        } rounded-b-xl`}
      >
        <p className="m-0 flex min-w-0 items-start gap-2 text-[13px] leading-5 text-slate-700 dark:text-slate-200">
          <span className="mt-[3px] shrink-0 rounded bg-white px-1.5 py-px text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-700">
            {next.tone === "done" || next.tone === "muted" ? "Status" : "Next"}
          </span>
          <span>{next.text}</span>
        </p>
        {next.actions ? <div className="flex shrink-0 flex-wrap gap-2">{next.actions}</div> : null}
      </div>
    </section>
  );
}
