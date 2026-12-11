/**
 * Courier in one card: parcels moved in the window, then how settled parcels ended.
 * Ratios use settled outcomes only (delivered + returned).
 */
function pct(n) {
  if (n == null || !Number.isFinite(Number(n))) return "—";
  return `${Number(n).toLocaleString("en-PK", { maximumFractionDigits: 1 })}%`;
}

function formatCount(n) {
  return (Number(n) || 0).toLocaleString("en-PK");
}

export function CourierCard({ data }) {
  const delivered = Number(data?.ordersDelivered) || 0;
  const returned = Number(data?.ordersReturned) || 0;
  const settled = delivered + returned;
  const stuck = Number(data?.stuckShipped) || 0;
  const dPct = settled > 0 ? (delivered / settled) * 100 : 0;

  const tiles = [
    { label: "Orders", value: data?.ordersReceived, color: "var(--text-primary)" },
    { label: "Dispatched", value: data?.ordersDispatched, color: "#0d9488" },
    { label: "Delivered", value: delivered, color: "#059669" },
    { label: "Returned", value: returned, color: "#ea580c" },
  ];

  return (
    <div className="dash-card p-5" data-card="courier">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          Courier
        </h3>
        <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
          {data?.range?.label}
        </span>
      </div>
      <p className="text-xs" style={{ color: "var(--text-muted)" }}>
        Parcels dispatched, delivered or returned in this period
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-lg border border-border-hairline px-3 py-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
              {t.label}
            </p>
            <p className="font-gauge mt-1 text-2xl font-bold tabular-nums" style={{ color: t.color }}>
              {formatCount(t.value)}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between text-xs" style={{ color: "var(--text-muted)" }}>
        <span>
          Delivered <strong style={{ color: "#059669" }}>{pct(data?.deliveryRatio)}</strong>
        </span>
        <span>
          Returned <strong style={{ color: "#ea580c" }}>{pct(data?.returnRatio)}</strong>
        </span>
      </div>
      <div
        className="mt-1.5 flex h-2.5 w-full overflow-hidden rounded-full"
        style={{ background: "color-mix(in srgb, var(--text-muted) 12%, transparent)" }}
        role="img"
        aria-label={`Delivered ${pct(data?.deliveryRatio)}, returned ${pct(data?.returnRatio)}`}
      >
        {settled > 0 ? (
          <>
            <div className="dash-grow h-full" style={{ width: `${dPct}%`, background: "linear-gradient(90deg,#059669,#34d399)" }} />
            <div className="h-full" style={{ width: `${100 - dPct}%`, background: "linear-gradient(90deg,#fb923c,#ea580c)" }} />
          </>
        ) : null}
      </div>

      {stuck > 0 ? (
        <p className="mt-3 rounded-lg px-3 py-2 text-xs text-orange-900 dark:text-orange-200" style={{ background: "color-mix(in srgb, #E67E22 14%, transparent)" }}>
          {formatCount(stuck)} parcels have shown &ldquo;shipped&rdquo; for over 10 days. Mark them delivered or
          returned so these numbers are right.
        </p>
      ) : null}
    </div>
  );
}
