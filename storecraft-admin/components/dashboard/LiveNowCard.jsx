/**
 * Live now: who is on the website in the last 90 seconds — count, pages, cities,
 * and (on demand) the full list. Shares one 15-second poll with the header pill.
 */
"use client";

import { useState } from "react";
import { Card, Skeleton, num } from "./ui";
import { useLivePresence } from "./LiveUsersCard";

function duration(sec) {
  const s = Math.max(0, Number(sec) || 0);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}

function MiniList({ title, rows }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="min-w-0">
      <p className="dsh-label mb-1.5">{title}</p>
      {rows.length ? (
        <ul className="space-y-1.5">
          {rows.map((r) => (
            <li key={r.key} className="relative overflow-hidden rounded-md px-2 py-1 text-[12.5px]">
              <span
                className="absolute inset-y-0 left-0 rounded-md"
                style={{ width: `${(r.count / max) * 100}%`, background: "var(--d-series-soft)", opacity: 0.7 }}
                aria-hidden
              />
              <span className="relative flex items-center justify-between gap-2">
                <span className="truncate" style={{ color: "var(--d-text)" }} title={r.title || r.label}>
                  {r.label}
                </span>
                <b className="tnum font-semibold" style={{ color: "var(--d-text)" }}>{r.count}</b>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="dsh-sub text-[12px]">—</p>
      )}
    </div>
  );
}

export function LiveNowCard() {
  const data = useLivePresence();
  const [open, setOpen] = useState(false);
  const visitors = data?.visitors || [];
  const count = visitors.length;
  const mobile = visitors.filter((v) => /mobile|phone|android|iphone/i.test(v.device || "")).length;

  return (
    <Card
      id="live-visitors"
      className="scroll-mt-20"
      title={
        <span className="flex items-center gap-2">
          <span className="dsh-live-dot" aria-hidden /> Live now
        </span>
      }
      subtitle="On the website in the last 90 seconds"
    >
      {data == null ? (
        <Skeleton className="h-8 w-16" />
      ) : (
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="tnum text-[28px] font-semibold leading-8 tracking-[-0.01em]" style={{ color: "var(--d-text)" }}>
              {num(count)}
            </div>
            <div className="dsh-sub mt-0.5 text-[12px]">{count === 1 ? "visitor" : "visitors"}</div>
          </div>
          <div className="text-right text-[12px]" style={{ color: "var(--d-sub)" }}>
            <div>
              <b className="tnum font-semibold" style={{ color: "var(--d-text)" }}>{num(data.onCheckout || 0)}</b> on checkout
            </div>
            {count ? (
              <div>
                <b className="tnum font-semibold" style={{ color: "var(--d-text)" }}>{Math.round((mobile / count) * 100)}%</b> on mobile
              </div>
            ) : null}
          </div>
        </div>
      )}

      {data?.error ? <p className="mt-3 text-[12px]" style={{ color: "var(--d-crit)" }}>Could not load live visitors.</p> : null}

      {count ? (
        <>
          <div className="mt-4 grid grid-cols-1 gap-4 border-t pt-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2" style={{ borderColor: "var(--d-border)" }}>
            <MiniList
              title="Looking at"
              rows={(data.topPaths || []).slice(0, 5).map((p) => ({ key: p.path, label: p.label, title: p.path, count: p.count }))}
            />
            <MiniList
              title="From"
              rows={(data.places || []).slice(0, 5).map((p) => ({ key: p.place, label: p.place, count: p.count }))}
            />
          </div>

          <button type="button" className="dsh-link mt-4" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
            {open ? "Hide list" : `See all ${count} ${count === 1 ? "visitor" : "visitors"}`}
          </button>

          {open ? (
            <ul className="dsh-divide mt-2 max-h-[420px] overflow-y-auto">
              {visitors.map((v) => (
                <li key={v.id} className="py-2 text-[12.5px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium" style={{ color: "var(--d-text)" }}>
                      {v.place || "Unknown location"}
                    </span>
                    <span className="tnum shrink-0" style={{ color: "var(--d-faint)" }}>
                      {duration(v.onSiteSec)} · {v.pageViews} {v.pageViews === 1 ? "page" : "pages"}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5" style={{ color: "var(--d-sub)" }}>
                    <span className="shrink-0">On</span>
                    <a href={v.nowUrl} target="_blank" rel="noreferrer" className="dsh-link truncate text-[12.5px]" title={v.nowPath}>
                      {v.nowLabel}
                    </a>
                    {v.nowKind === "checkout" ? <span className="dsh-badge dsh-warn">Checkout</span> : null}
                  </div>
                  {[v.device, v.network, v.source].filter(Boolean).length ? (
                    <div className="truncate text-[11.5px]" style={{ color: "var(--d-faint)" }}>
                      {[v.device, v.network, v.source && `from ${v.source}`].filter(Boolean).join(" · ")}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
          <p className="mt-3 text-[11px] leading-4" style={{ color: "var(--d-faint)" }}>
            City comes from the internet connection, so it&apos;s approximate. Mobile data often shows the
            network&apos;s nearest big city.
          </p>
        </>
      ) : data && !data.error ? (
        <p className="dsh-sub mt-3">Nobody is on the website right now.</p>
      ) : null}
    </Card>
  );
}
