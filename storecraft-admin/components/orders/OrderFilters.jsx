/**
 * Orders list search + filter pills, laid out like Shopify's index filters:
 * one search box, then a pill per filter that opens its choices, plus "Clear all".
 * Every filter the old dropdown row had is here (status, payment, reply, came from, dates, tag).
 */
"use client";

import { forwardRef } from "react";
import { ChevronDown, Search, X } from "lucide-react";
import { ORIGIN_FILTER_OPTIONS } from "@/lib/orderOrigin";
import { looksLikeTrackingId } from "@/lib/orderSearch";
import { OpPopover } from "./OpPopover";

export const STATUS_OPTIONS = [
  ["pending", "Pending"],
  ["confirmed", "Confirmed"],
  ["processing", "Processing"],
  ["packed", "Packed"],
  ["shipped", "Dispatched"],
  ["delivered", "Delivered"],
  ["returned", "Returned"],
  ["cancelled", "Cancelled"],
  ["refunded", "Refunded"],
  ["disputed", "Disputed"],
];
export const PAYMENT_OPTIONS = [
  ["unpaid", "Payment pending"],
  ["paid", "Paid"],
  ["partial", "Partly paid"],
  ["refunded", "Refunded"],
];
export const REPLY_OPTIONS = [
  ["yes", "Customer said yes"],
  ["waiting", "Waiting for customer"],
];

/** What the search box holds, so we can say how we're searching. */
export function searchKind(q) {
  const s = String(q || "").trim();
  if (!s) return null;
  if (looksLikeTrackingId(s)) return { kind: "tracking", text: "Tracking number: searching every order, whatever its status" };
  const digits = s.replace(/[\s+-]/g, "");
  if (/^(0|92)?3\d{9}$/.test(digits)) return { kind: "phone", text: "Phone number: every order from this customer" };
  if (/^#?[A-Za-z]{0,6}-?\d{3,7}$/.test(s)) return { kind: "order", text: "Order number" };
  if (/@/.test(s)) return { kind: "email", text: "Email address" };
  return { kind: "text", text: "Name, city, product or note" };
}

const fmtDay = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "");

function ChoicePill({ label, value, options, onChange }) {
  const current = options.find(([v]) => v === value);
  const active = value && value !== "all";
  return (
    <span className={`op-fpill${active ? " is-active" : ""}`}>
      <OpPopover
        className="op-fpill-btn"
        label={
          <>
            {active ? `${label}: ${current ? current[1] : value}` : label}
            <ChevronDown size={14} aria-hidden />
          </>
        }
        width={230}
      >
        {(close) => (
          <ul className="op-menu" role="listbox" aria-label={label}>
            {options.map(([v, l]) => (
              <li key={v}>
                <button
                  type="button"
                  role="option"
                  aria-selected={v === value}
                  className="op-menu-item"
                  onClick={() => {
                    onChange(v);
                    close();
                  }}
                >
                  {l}
                </button>
              </li>
            ))}
          </ul>
        )}
      </OpPopover>
      {active ? (
        <button type="button" className="op-fpill-x" aria-label={`Remove ${label} filter`} onClick={() => onChange("all")}>
          <X size={13} aria-hidden />
        </button>
      ) : null}
    </span>
  );
}

const shiftDays = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString("en-CA");
};
const DATE_PRESETS = [
  ["Today", 0, 0],
  ["Yesterday", -1, -1],
  ["Last 7 days", -6, 0],
  ["Last 30 days", -29, 0],
  ["Last 90 days", -89, 0],
];

export const OrderFilters = forwardRef(function OrderFilters(
  {
    search,
    onSearchChange,
    onSearchEnter,
    status,
    onStatusChange,
    paymentStatus,
    onPaymentStatusChange,
    dateFrom,
    dateTo,
    onDateFromChange,
    onDateToChange,
    tag = "",
    onTagChange,
    customerConfirm = "all",
    onCustomerConfirmChange,
    origin = "all",
    onOriginChange,
    onClearAll,
  },
  searchRef
) {
  const kind = searchKind(search);
  const dateActive = Boolean(dateFrom || dateTo);
  const anyActive =
    dateActive ||
    (status && status !== "all") ||
    (paymentStatus && paymentStatus !== "all") ||
    (customerConfirm && customerConfirm !== "all") ||
    (origin && origin !== "all") ||
    Boolean(tag) ||
    Boolean(search);
  const dateLabel = dateActive
    ? dateFrom === dateTo
      ? `Date: ${fmtDay(dateFrom)}`
      : `Date: ${fmtDay(dateFrom) || "start"} – ${fmtDay(dateTo) || "today"}`
    : "Date";

  return (
    <div className="op-filterbar">
      <div className="op-searchbox">
        <Search size={16} className="op-searchbox-icon" aria-hidden />
        <input
          ref={searchRef}
          type="search"
          placeholder="Search orders: tracking number, order #, phone, name, city…"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") onSearchEnter?.();
            if (e.key === "Escape" && search) {
              e.preventDefault();
              onSearchChange("");
            }
          }}
          autoComplete="off"
          spellCheck={false}
          aria-label="Search orders"
        />
        {!search ? (
          <kbd className="op-kbd" title="Press / to search">
            /
          </kbd>
        ) : null}
      </div>
      {kind ? <p className="op-search-hint">{kind.text}</p> : null}

      <div className="op-fpills" role="group" aria-label="Filters">
        <ChoicePill label="Order status" value={status} options={STATUS_OPTIONS} onChange={onStatusChange} />
        <ChoicePill label="Payment" value={paymentStatus} options={PAYMENT_OPTIONS} onChange={onPaymentStatusChange} />
        <ChoicePill label="Customer reply" value={customerConfirm} options={REPLY_OPTIONS} onChange={onCustomerConfirmChange} />
        <ChoicePill
          label="Came from"
          value={origin}
          options={ORIGIN_FILTER_OPTIONS.filter((o) => o.value !== "all").map((o) => [o.value, o.label])}
          onChange={onOriginChange}
        />

        <span className={`op-fpill${dateActive ? " is-active" : ""}`}>
          <OpPopover
            className="op-fpill-btn"
            label={
              <>
                {dateLabel}
                <ChevronDown size={14} aria-hidden />
              </>
            }
            width={260}
          >
            {(close) => (
              <div className="op-pop-body">
                <ul className="op-menu">
                  {DATE_PRESETS.map(([l, a, b]) => (
                    <li key={l}>
                      <button
                        type="button"
                        className="op-menu-item"
                        aria-pressed={dateFrom === shiftDays(a) && dateTo === shiftDays(b)}
                        onClick={() => {
                          onDateFromChange(shiftDays(a));
                          onDateToChange(shiftDays(b));
                          close();
                        }}
                      >
                        {l}
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="op-pop-dates">
                  <label>
                    From
                    <input type="date" className="op-input" value={dateFrom} max={dateTo || undefined} onChange={(e) => onDateFromChange(e.target.value)} />
                  </label>
                  <label>
                    To
                    <input type="date" className="op-input" value={dateTo} min={dateFrom || undefined} onChange={(e) => onDateToChange(e.target.value)} />
                  </label>
                </div>
              </div>
            )}
          </OpPopover>
          {dateActive ? (
            <button
              type="button"
              className="op-fpill-x"
              aria-label="Remove date filter"
              onClick={() => {
                onDateFromChange("");
                onDateToChange("");
              }}
            >
              <X size={13} aria-hidden />
            </button>
          ) : null}
        </span>

        <span className={`op-fpill${tag ? " is-active" : ""}`}>
          <OpPopover
            className="op-fpill-btn"
            label={
              <>
                {tag ? `Tagged with: ${tag}` : "Tagged with"}
                <ChevronDown size={14} aria-hidden />
              </>
            }
            width={240}
          >
            <div className="op-pop-body">
              <label className="op-pop-label">
                Tag
                <input
                  type="text"
                  className="op-input"
                  placeholder="e.g. priority"
                  value={tag}
                  autoFocus
                  onChange={(e) => onTagChange?.(e.target.value)}
                />
              </label>
            </div>
          </OpPopover>
          {tag ? (
            <button type="button" className="op-fpill-x" aria-label="Remove tag filter" onClick={() => onTagChange?.("")}>
              <X size={13} aria-hidden />
            </button>
          ) : null}
        </span>

        {anyActive ? (
          <button type="button" className="op-fclear" onClick={onClearAll}>
            Clear all
          </button>
        ) : null}
      </div>
    </div>
  );
});
