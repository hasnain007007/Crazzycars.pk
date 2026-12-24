"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { RefreshCw, MessageCircle } from "lucide-react";
import { formatAdminPrice } from "@/lib/currency";
import { AdminPage, PageHeader, StatRow, Segmented, MoreMenu } from "@/components/ui/AdminPage";

const NOT_WANTED_REASONS = {
  not_home: "Was not at home / busy",
  changed_mind: "Changed their mind",
  mistake: "Ordered by mistake",
  price: "Price or delivery charge too high",
  too_slow: "Took too long to arrive",
  bought_elsewhere: "Bought it somewhere else",
  did_not_order: "Did not place this order",
  advance: "Did not want to pay the advance",
  other: "Other reason",
};

const STAFF_ACTIONS = {
  reattempt: "Asked courier to deliver again",
  return: "Letting it come back",
  resolved: "Sorted out",
};

const TONE = {
  amber: "adm-badge adm-badge-warn",
  rose: "adm-badge adm-badge-crit",
  sky: "adm-badge adm-badge-info",
  slate: "adm-badge",
};

function ago(d) {
  if (!d) return "";
  const ms = Date.now() - new Date(d).getTime();
  if (!Number.isFinite(ms)) return "";
  const h = Math.round(ms / 36e5);
  if (h < 1) return "just now";
  if (h < 24) return `${h}h ago`;
  const days = Math.round(h / 24);
  return `${days}d ago`;
}

async function post(body) {
  const res = await fetch("/api/orders/delivery-problems", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.success) throw new Error(json.error || "Could not save.");
  return json;
}

export function DeliveryProblemsPage() {
  const [view, setView] = useState("open");
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [selected, setSelected] = useState(new Set());
  const [queue, setQueue] = useState(null); // { items, index }

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/orders/delivery-problems?view=${view}&days=${days}`, { credentials: "include" });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      setData(json);
      setSelected(new Set());
    } catch (e) {
      toast.error(e.message || "Could not load delivery problems.");
    } finally {
      setLoading(false);
    }
  }, [view, days]);

  useEffect(() => {
    // Start after the effect, so loading state is not set inside it.
    void Promise.resolve().then(load);
  }, [load]);

  const rows = useMemo(() => data?.problems || [], [data]);
  const f = data?.funnel;

  const patchRow = (id, issue) =>
    setData((d) => (d ? { ...d, problems: d.problems.map((p) => (p.id === id ? { ...p, issue: { ...p.issue, ...issue } } : p)) } : d));

  async function checkCouriers() {
    setSyncing(true);
    try {
      const res = await fetch("/api/orders/sync-live", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === false) throw new Error(json.error || "Courier check failed.");
      toast.success("Courier tracking checked.");
      await load();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setSyncing(false);
    }
  }

  async function startMessages(ids) {
    try {
      const json = await post({ action: "prepare", orderIds: ids });
      const items = json.results.filter((r) => r.waUrl);
      const skipped = json.results.filter((r) => !r.waUrl);
      if (skipped.length) toast(`${skipped.length} skipped: ${skipped.map((s) => `${s.orderNumber} (${s.error})`).join(", ")}`, { duration: 7000 });
      if (!items.length) return;
      if (items.length === 1) {
        openOne(items[0]);
        return;
      }
      setQueue({ items, index: 0 });
    } catch (e) {
      toast.error(e.message);
    }
  }

  async function openOne(item) {
    window.open(item.waUrl, "_blank", "noopener,noreferrer");
    try {
      const json = await post({ action: "messaged", orderId: item.orderId });
      patchRow(item.orderId, json.issue);
    } catch {
      /* the message still opened */
    }
  }

  async function act(id, body, done) {
    try {
      const json = await post({ ...body, orderId: id });
      patchRow(id, json.issue);
      if (done) toast.success(done);
      if (json.issue && json.issue.open === false && view === "open") {
        setData((d) => (d ? { ...d, problems: d.problems.filter((p) => p.id !== id) } : d));
      }
    } catch (e) {
      toast.error(e.message);
    }
  }

  const allIds = useMemo(() => rows.map((r) => r.id), [rows]);
  const allSelected = allIds.length > 0 && allIds.every((id) => selected.has(id));
  const notMessaged = rows.filter((r) => r.issue.open && !r.issue.messagedAt).map((r) => r.id);

  return (
    <AdminPage wide>
      <PageHeader
        title="Delivery problems"
        subtitle="Parcels the courier could not deliver, or that are coming back. Message the customer, see their answer, and tell the courier what to do."
        actions={
          <>
            <button type="button" className="adm-btn" onClick={checkCouriers} disabled={syncing} title="Check the latest status of every parcel on its way">
              <RefreshCw aria-hidden className={syncing ? "animate-spin" : ""} />
              {syncing ? "Checking couriers…" : "Check couriers now"}
            </button>
            {notMessaged.length ? (
              <button type="button" className="adm-btn adm-btn-primary" onClick={() => startMessages(notMessaged)}>
                <MessageCircle aria-hidden />
                Message {notMessaged.length} not yet messaged
              </button>
            ) : null}
          </>
        }
      />

      {f ? (
        <StatRow
          label="Delivery funnel"
          items={[
            { label: `Shipped (last ${f.days} days)`, value: f.shipped },
            { label: "Still on the way", value: f.onTheWay },
            { label: "Delivered", value: f.delivered, note: `${f.deliveryRate}% of finished parcels` },
            { label: "Came back", value: f.returned, tone: f.returned ? "crit" : undefined },
            { label: "Had a delivery problem", value: f.hadProblem, note: `${f.problemRate}% of shipped` },
            { label: "Delivered after a problem", value: f.savedAfterProblem },
            { label: "Need action now", value: f.openProblems, tone: f.openProblems ? "crit" : undefined },
          ]}
        />
      ) : null}

      {data ? (
        <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", marginBottom: 16 }}>
          <section className="adm-card adm-card-pad">
            <h2 className="adm-card-title">Why deliveries failed</h2>
            <p className="adm-card-sub">What the courier reported, last {days} days</p>
            {data.reasons.length ? (
              <div style={{ marginTop: 10 }}>
                {data.reasons.map((r) => (
                  <div key={r.type} className="adm-rank-row" style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderTop: "1px solid var(--a-border)" }}>
                    <span>{r.label}</span>
                    <span className="adm-note">
                      {r.count} · {r.delivered} delivered · {r.returned} came back
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="adm-note" style={{ marginTop: 10 }}>No delivery problems recorded yet. They appear here after a courier check.</p>
            )}
          </section>
          <section className="adm-card adm-card-pad">
            <h2 className="adm-card-title">What customers told us</h2>
            <p className="adm-card-sub">Why they did not want the parcel</p>
            {data.customerReasons.length ? (
              <div style={{ marginTop: 10 }}>
                {data.customerReasons.map((r) => (
                  <div key={r.reason} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderTop: "1px solid var(--a-border)" }}>
                    <span>{r.label}</span>
                    <span className="adm-note">{r.count}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="adm-note" style={{ marginTop: 10 }}>No answers yet. Customers answer from the link in the WhatsApp message.</p>
            )}
          </section>
          <section className="adm-card adm-card-pad">
            <h2 className="adm-card-title">By courier</h2>
            <p className="adm-card-sub">Last {days} days</p>
            <div style={{ marginTop: 10 }}>
              {data.couriers.map((c) => (
                <div key={c.courier} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderTop: "1px solid var(--a-border)" }}>
                  <span>{c.courier}</span>
                  <span className="adm-note">
                    {c.shipped} shipped · {c.deliveryRate}% delivered · {c.problems} problems
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      <div className="adm-toolbar">
        <Segmented
          label="Show"
          value={view}
          onChange={setView}
          options={[
            { value: "open", label: "Need action" },
            { value: "replied", label: "Customer replied" },
            { value: "closed", label: "Closed" },
            { value: "all", label: "All" },
          ]}
        />
        <select className="adm-select" aria-label="Period" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
          <option value={365}>Last year</option>
        </select>
      </div>

      {queue ? (
        <div className="adm-bulkbar" role="status">
          <span>
            Message {queue.index + 1} of {queue.items.length}: <strong>{queue.items[queue.index].orderNumber}</strong>
          </span>
          <div className="adm-actions">
            <button
              type="button"
              className="adm-btn adm-btn-sm adm-btn-primary"
              onClick={() => {
                openOne(queue.items[queue.index]);
                setQueue((q) => (q.index + 1 < q.items.length ? { ...q, index: q.index + 1 } : null));
              }}
            >
              Open WhatsApp
            </button>
            <button type="button" className="adm-btn adm-btn-sm" onClick={() => setQueue((q) => (q.index + 1 < q.items.length ? { ...q, index: q.index + 1 } : null))}>
              Skip
            </button>
            <button type="button" className="adm-btn adm-btn-sm" onClick={() => setQueue(null)}>
              Stop
            </button>
          </div>
        </div>
      ) : selected.size ? (
        <div className="adm-bulkbar">
          <span>{selected.size} selected</span>
          <div className="adm-actions">
            <button type="button" className="adm-btn adm-btn-sm adm-btn-primary" onClick={() => startMessages([...selected])}>
              Message selected
            </button>
            <button type="button" className="adm-btn adm-btn-sm" onClick={() => setSelected(new Set())}>
              Clear
            </button>
          </div>
        </div>
      ) : null}

      <section className="adm-card">
        {loading ? (
          <div className="adm-empty">Loading…</div>
        ) : rows.length === 0 ? (
          <div className="adm-empty">
            {view === "open" ? "No open delivery problems. Press “Check couriers now” to look for new ones." : "Nothing here for this period."}
          </div>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th style={{ width: 32 }}>
                    <input
                      type="checkbox"
                      aria-label="Select all"
                      checked={allSelected}
                      onChange={() => setSelected(allSelected ? new Set() : new Set(allIds))}
                    />
                  </th>
                  <th>Order</th>
                  <th>Problem</th>
                  <th>Courier says</th>
                  <th>Messaged</th>
                  <th>Customer said</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Select ${r.orderNumber}`}
                        checked={selected.has(r.id)}
                        onChange={() =>
                          setSelected((s) => {
                            const n = new Set(s);
                            if (n.has(r.id)) n.delete(r.id);
                            else n.add(r.id);
                            return n;
                          })
                        }
                      />
                    </td>
                    <td>
                      <Link href={`/orders/${r.id}`} className="adm-link">
                        {r.orderNumber}
                      </Link>
                      <div className="adm-note">
                        {r.customerName} · {r.city}
                      </div>
                      <div className="adm-note">
                        {r.phone} · {r.codDue ? `COD ${formatAdminPrice(r.codDue)}` : formatAdminPrice(r.total)}
                      </div>
                    </td>
                    <td>
                      <span className={TONE[r.issue.tone] || TONE.slate}>{r.issue.label}</span>
                      <div className="adm-note">
                        {r.issue.attempts ? `${r.issue.attempts} failed ${r.issue.attempts === 1 ? "try" : "tries"} · ` : ""}
                        {ago(r.issue.at || r.issue.detectedAt)}
                        {r.issue.reattempting ? " · rider trying again" : ""}
                      </div>
                      {r.issue.staffAction ? <div className="adm-note">{STAFF_ACTIONS[r.issue.staffAction.action] || r.issue.staffAction.action}</div> : null}
                    </td>
                    <td>
                      <div className="adm-note" style={{ maxWidth: 260 }}>
                        {r.courier}: {r.issue.reason || r.lastStatus || "—"}
                      </div>
                      {r.issue.latest && r.issue.latest !== r.issue.reason ? (
                        <div className="adm-note" style={{ maxWidth: 260 }}>
                          Now: {r.issue.latest}
                        </div>
                      ) : null}
                    </td>
                    <td>
                      {r.issue.messagedAt ? (
                        <span className="adm-badge adm-badge-ok">Sent {ago(r.issue.messagedAt)}</span>
                      ) : r.issue.lastMessagedAt ? (
                        <span className="adm-badge adm-badge-warn">New try, not messaged</span>
                      ) : (
                        <span className="adm-badge">Not yet</span>
                      )}
                    </td>
                    <td>
                      {r.issue.replyText ? (
                        <div style={{ maxWidth: 240 }}>
                          <span className={r.issue.reply?.choice === "not_wanted" ? "adm-badge adm-badge-crit" : "adm-badge adm-badge-ok"}>
                            {r.issue.replyText.split(":")[0]}
                          </span>
                          <div className="adm-note">{r.issue.replyText.split(":").slice(1).join(":")}</div>
                          {r.issue.reply?.address ? <div className="adm-note">New address: {r.issue.reply.address}</div> : null}
                          <div className="adm-note">{ago(r.issue.reply?.at)}</div>
                        </div>
                      ) : (
                        <span className="adm-note">No answer yet</span>
                      )}
                    </td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      <button type="button" className="adm-btn adm-btn-sm adm-btn-primary" onClick={() => startMessages([r.id])} title="Open WhatsApp with a message written for this problem">
                        Message
                      </button>{" "}
                      <MoreMenu label={`More for ${r.orderNumber}`}>
                        {Object.entries(STAFF_ACTIONS).map(([k, v]) => (
                          <button key={k} type="button" role="menuitem" onClick={() => act(r.id, { action: "staff", staffAction: k }, v)}>
                            {v}
                          </button>
                        ))}
                        <div style={{ padding: "6px 10px", fontSize: 12, color: "var(--a-muted, #6b7280)" }}>Why they did not take it</div>
                        {Object.entries(NOT_WANTED_REASONS).map(([k, v]) => (
                          <button key={k} type="button" role="menuitem" onClick={() => act(r.id, { action: "reason", reason: k }, "Reason saved")}>
                            {r.issue.notWantedReason === k ? "✓ " : ""}
                            {v}
                          </button>
                        ))}
                        {r.issue.open ? (
                          <button type="button" role="menuitem" onClick={() => act(r.id, { action: "close" }, "Closed")}>
                            Close without action
                          </button>
                        ) : (
                          <button type="button" role="menuitem" onClick={() => act(r.id, { action: "reopen" }, "Reopened")}>
                            Reopen
                          </button>
                        )}
                      </MoreMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AdminPage>
  );
}
