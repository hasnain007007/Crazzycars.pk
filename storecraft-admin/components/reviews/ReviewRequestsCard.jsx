"use client";

/**
 * Asking delivered customers for a review: the on/off switch and timing for the automatic email,
 * how well it works, and the list of customers to ask on WhatsApp (free, one tap each).
 */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { Segmented, StatRow } from "@/components/ui/AdminPage";
import { openWhatsApp } from "@/components/orders/OrderWhatsAppButton";

const PAGE = 15;

const day = (d) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Karachi" }) : "";

const EMPTY = {
  whatsapp: "Every delivered order has been asked.",
  scheduled: "No emails waiting to go out.",
  asked: "Nobody is waiting to reply.",
  reviewed: "No reviews from delivered orders yet.",
  stopped: "Nobody has opted out.",
};

function whatHappened(r) {
  if (r.state === "scheduled") {
    if (r.emailFailed) return "Email did not go through. Trying again tomorrow";
    if (r.waitUntil) return `Asked about another order. Email from ${day(r.waitUntil)}`;
    return new Date(r.dueAt) > new Date() ? `Email goes out on ${day(r.dueAt)}` : "Email goes out soon (10 am to 9 pm)";
  }
  if (r.state === "reviewed") return `Reviewed on ${day(r.reviewedAt)}`;
  if (r.state === "stopped") return "Asked us to stop";
  if (r.state === "whatsapp") return r.emailFailed ? "Email did not go through" : r.hasEmail ? "Not asked yet" : "No email address";
  const parts = [];
  if (r.emailAt) parts.push(`Emailed ${day(r.emailAt)}`);
  if (r.reminderAt) parts.push(`reminded ${day(r.reminderAt)}`);
  if (r.whatsappAt) parts.push(`WhatsApp ${day(r.whatsappAt)}`);
  if (r.openedAt) parts.push("opened the link");
  return parts.join(", ") || "Asked";
}

export function ReviewRequestsCard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("whatsapp");
  const [shown, setShown] = useState(PAGE);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/reviews/requests", { credentials: "include" });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Could not load");
      setData(json);
      setForm(json.settings);
      setError("");
    } catch (e) {
      setError(e.message || "Could not load");
    }
  }, []);

  useEffect(() => {
    queueMicrotask(load);
  }, [load]);

  async function save(next) {
    setSaving(true);
    try {
      const res = await fetch("/api/reviews/requests", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Could not save");
      toast.success("Saved");
      await load();
    } catch (e) {
      toast.error(e.message || "Could not save");
    } finally {
      setSaving(false);
    }
  }

  async function ask(row) {
    setBusyId(row.id);
    try {
      const json = await fetch(`/api/orders/${row.id}/wa-links`, { credentials: "include" }).then((r) => r.json());
      if (!json.success || !json.reviewMessage) throw new Error(json.error || "Could not make the review link.");
      if (!openWhatsApp(row.phone, json.reviewMessage)) return;
      await fetch(`/api/orders/${row.id}/review-requested`, { method: "POST", credentials: "include" });
      await load();
    } catch (e) {
      toast.error(e.message || "Could not open WhatsApp");
    } finally {
      setBusyId("");
    }
  }

  if (error) {
    return (
      <section className="adm-card">
        <p className="adm-card-pad text-sm text-[var(--a-critical)]">{error}</p>
      </section>
    );
  }
  if (!data || !form) {
    return (
      <section className="adm-card">
        <p className="adm-card-pad text-sm text-[var(--a-sub)]">Loading review requests…</p>
      </section>
    );
  }

  const { counts, totals, settings } = data;
  const rows = data.rows.filter((r) => r.state === tab);
  const changed = JSON.stringify(form) !== JSON.stringify(settings);
  const share = (n, of) => (of ? `${Math.round((n / of) * 100)}%` : undefined);
  const num = (key, min, max) => (
    <input
      type="number"
      min={min}
      max={max}
      value={form[key]}
      disabled={!form.enabled || (key === "reminderAfterDays" && !form.reminderEnabled)}
      onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
      className="adm-input"
      style={{ width: 64, textAlign: "center" }}
      aria-label={key === "daysAfterDelivery" ? "Days after delivery" : "Days before the reminder"}
    />
  );

  return (
    <>
      <StatRow
        label="Review requests"
        items={[
          { label: "Delivered, last 60 days", value: totals.delivered },
          { label: "Asked for a review", value: totals.asked, note: share(totals.asked, totals.delivered) },
          { label: "Opened the link", value: totals.opened, note: share(totals.opened, totals.asked) },
          { label: "Left a review", value: totals.reviewed, note: share(totals.reviewed, totals.asked) },
        ]}
      />

      <section className="adm-card" aria-label="Ask for reviews">
        <div className="adm-card-head">
          <div>
            <h2 className="adm-card-title">Ask for reviews</h2>
            <p className="adm-card-sub">
              {settings.enabled
                ? "Customers with an email are asked automatically. Ask the rest on WhatsApp below."
                : "Automatic emails are off. Ask customers on WhatsApp below."}
            </p>
          </div>
          <button
            type="button"
            className="adm-switch"
            role="switch"
            aria-checked={settings.enabled}
            aria-label="Automatic review emails"
            disabled={saving}
            onClick={() => save({ ...settings, enabled: !settings.enabled })}
          >
            <span />
          </button>
        </div>

        <div
          className="flex flex-wrap items-center gap-x-5 gap-y-3 px-4 pb-4 pt-3 text-[13px] text-[var(--a-text)]"
          style={{ borderBottom: "1px solid var(--a-border)" }}
        >
          <span className="flex items-center gap-2">Email {num("daysAfterDelivery", 1, 14)} days after delivery</span>
          <span className="flex items-center gap-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.reminderEnabled}
                disabled={!form.enabled}
                onChange={(e) => setForm((f) => ({ ...f, reminderEnabled: e.target.checked }))}
              />
              One reminder after
            </label>
            {num("reminderAfterDays", 3, 21)} more days if there is no review
          </span>
          {changed ? (
            <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" disabled={saving} onClick={() => save(form)}>
              {saving ? "Saving…" : "Save"}
            </button>
          ) : null}
        </div>

        <div className="adm-toolbar">
          <Segmented
            label="Review requests"
            value={tab}
            onChange={(v) => {
              setTab(v);
              setShown(PAGE);
            }}
            options={[
              { value: "whatsapp", label: "Delivered, not yet asked", count: counts.whatsapp },
              { value: "scheduled", label: "Email going out", count: counts.scheduled },
              { value: "asked", label: "Asked, no review yet", count: counts.asked },
              { value: "reviewed", label: "Reviewed", count: counts.reviewed },
              ...(counts.stopped ? [{ value: "stopped", label: "Opted out", count: counts.stopped }] : []),
            ]}
          />
        </div>

        {rows.length ? (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Product</th>
                  <th>Delivered</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, shown).map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap">
                      <Link href={`/orders/${r.id}`} className="font-semibold hover:underline">
                        {r.orderNumber}
                      </Link>
                    </td>
                    <td>
                      {r.name}
                      {r.city ? <span className="adm-muted"> · {r.city}</span> : null}
                    </td>
                    <td className="max-w-[320px]">
                      <span className="block truncate" title={r.item}>
                        {r.item || "—"}
                      </span>
                      {r.moreItems ? <span className="adm-muted">+ {r.moreItems} more</span> : null}
                    </td>
                    <td className="whitespace-nowrap">{day(r.deliveredAt) || "—"}</td>
                    <td>{whatHappened(r)}</td>
                    <td className="adm-num">
                      {(r.state === "whatsapp" || r.state === "asked") && r.phone ? (
                        <button type="button" className="adm-btn adm-btn-sm" disabled={Boolean(busyId)} onClick={() => ask(r)}>
                          {busyId === r.id ? "Opening…" : r.state === "asked" ? "Remind on WhatsApp" : "Ask on WhatsApp"}
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="adm-card-pad text-sm text-[var(--a-sub)]">{EMPTY[tab]}</p>
        )}
        {rows.length > shown ? (
          <div className="adm-card-foot">
            <span>
              Showing {shown} of {rows.length}
            </span>
            <button type="button" className="adm-btn adm-btn-sm" onClick={() => setShown((n) => n + 30)}>
              Show more
            </button>
          </div>
        ) : null}
      </section>
    </>
  );
}
