"use client";

/**
 * Cart recovery funnel: how many carts we could reach, reminded, brought back and turned into orders,
 * plus the same numbers per channel (phone notification / WhatsApp / email).
 */
import { useEffect, useState } from "react";
import { formatAdminPrice } from "@/lib/currency";
import { Segmented } from "@/components/ui/AdminPage";

const pct = (n, of) => (of > 0 ? Math.round((n / of) * 100) : 0);

const STEPS = [
  { key: "added", label: "Added to cart", note: "Carts started in this period" },
  { key: "reachable", label: "Can be reached", note: "Allowed notifications, or left a phone or email" },
  { key: "reminded", label: "Reminded", note: "Got at least one reminder" },
  { key: "clicked", label: "Came back", note: "Opened a reminder" },
  { key: "orderedAfterReminder", label: "Ordered after a reminder", note: "Placed the order after getting a reminder" },
];

export function CartFunnelCard() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/abandoned-carts/funnel?days=${days}`, { credentials: "include" })
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return;
        if (json?.success) {
          setData(json);
          setError("");
        } else setError(json?.error || "Could not load");
      })
      .catch(() => !cancelled && setError("Could not load"));
    return () => {
      cancelled = true;
    };
  }, [days]);

  const t = data?.totals;
  const top = t?.added || 0;

  return (
    <section className="adm-card" aria-label="Cart recovery">
      <div className="adm-card-head">
        <div>
          <h2 className="adm-card-title">Cart recovery</h2>
          <p className="adm-card-sub">
            {t
              ? `${formatAdminPrice(t.recoveredValue)} came back as orders out of ${formatAdminPrice(t.value)} added to carts.`
              : "How many shoppers we reminded and how many came back to order."}
          </p>
        </div>
        <Segmented
          label="Period"
          value={String(days)}
          onChange={(v) => setDays(Number(v))}
          options={[
            { value: "7", label: "7 days" },
            { value: "30", label: "30 days" },
          ]}
        />
      </div>

      {error ? (
        <p className="adm-card-pad text-sm text-[var(--a-critical)]">{error}</p>
      ) : !t ? (
        <p className="adm-card-pad text-sm text-[var(--a-sub)]">Loading…</p>
      ) : (
        <div className="grid gap-5 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
            {STEPS.map((s) => {
              const n = t[s.key] || 0;
              const share = pct(n, top);
              return (
                <li key={s.key} title={s.note}>
                  <div className="flex items-baseline justify-between gap-3 text-[13px]">
                    <span className="text-[var(--a-text)]">{s.label}</span>
                    <span className="tabular-nums text-[var(--a-text)]">
                      <strong className="font-semibold">{n.toLocaleString("en-PK")}</strong>
                      {s.key !== "added" ? <span className="ml-1.5 text-[var(--a-sub)]">{share}%</span> : null}
                    </span>
                  </div>
                  <div className="mt-1 h-2 rounded bg-[var(--a-neutral-bg)]">
                    <div
                      className="h-2 rounded bg-[var(--a-info)]"
                      style={{ width: `${n > 0 ? Math.max(share, 1) : 0}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ol>

          <div className="min-w-0">
            <table className="w-full text-[13px]">
              <caption className="sr-only">Results by channel</caption>
              <thead>
                <tr className="text-left text-[12px] text-[var(--a-sub)]">
                  <th className="pb-2 font-medium">Channel</th>
                  <th className="pb-2 text-right font-medium">Can reach</th>
                  <th className="pb-2 text-right font-medium">Reminded</th>
                  <th className="pb-2 text-right font-medium">Came back</th>
                  <th className="pb-2 text-right font-medium">Ordered</th>
                </tr>
              </thead>
              <tbody>
                {(data.channels || []).map((c) => (
                  <tr key={c.key} className="border-t border-[var(--a-border)] text-[var(--a-text)]">
                    <td className="py-2">
                      {c.label}
                      {c.key === "whatsapp" && !data.whatsappConfigured ? (
                        <span className="block text-[11px] text-[var(--a-sub)]">Automatic sending not set up</span>
                      ) : null}
                    </td>
                    <td className="py-2 text-right tabular-nums">{c.reachable}</td>
                    <td className="py-2 text-right tabular-nums">{c.reminded}</td>
                    <td className="py-2 text-right tabular-nums">
                      {c.clicked}
                      {c.reminded ? <span className="ml-1 text-[var(--a-sub)]">({pct(c.clicked, c.reminded)}%)</span> : null}
                    </td>
                    <td className="py-2 text-right tabular-nums font-semibold">{c.ordered}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-[12px] text-[var(--a-sub)]">
              {t.ordered} carts became orders in total; {t.orderedAfterReminder} of them after a reminder. An order counts
              for a channel when the shopper opened that channel’s reminder first.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
