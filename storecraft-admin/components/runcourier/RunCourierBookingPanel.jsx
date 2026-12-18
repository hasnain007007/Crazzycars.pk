"use client";

/**
 * Standalone Run Courier booking panel for Order Detail.
 * Does not touch PostEx booking UI or handlers.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  RUN_COURIER_APIS,
  RUN_COURIER_DEFAULT_API,
  RUN_COURIER_PRODUCT_TYPES,
  RUN_COURIER_SERVICE_TYPES,
  pickRunCourierSelectApi,
  runCourierApiLabel,
} from "@/lib/runcourier";
import RunCourierCitySelect from "@/components/runcourier/RunCourierCitySelect";
import { isCodAdvanceUnpaid } from "@/lib/codAdvanceGate";
import { formatAdminPrice, roundRupees } from "@/lib/currency";
import { partialRemainingCod } from "@/lib/codRemaining";

function defaultCod(order, orderTotal) {
  const status = String(order?.paymentStatus || "").toLowerCase();
  // Fresh total minus advance — the saved remainingCod can be from before items were added.
  if (status === "partial") return partialRemainingCod(order, orderTotal);
  if (status === "paid") return 0;
  return Math.max(0, Math.round(Number(orderTotal) || 0));
}

export default function RunCourierBookingPanel({
  order,
  orderTotal = 0,
  courierSettings = {},
  rebook = false,
  onBooked,
  onCancelForm,
}) {
  const [carriers, setCarriers] = useState(RUN_COURIER_APIS);
  const [cities, setCities] = useState([]);
  const [cityName, setCityName] = useState("");
  const [cityAudit, setCityAudit] = useState(null);
  const [citiesLoading, setCitiesLoading] = useState(false);
  const [selectedApi, setSelectedApi] = useState(() =>
    pickRunCourierSelectApi(
      courierSettings.runCourierDefaultApi || RUN_COURIER_DEFAULT_API || order?.runCourierApi,
      RUN_COURIER_APIS
    )
  );
  const [productType, setProductType] = useState(
    courierSettings.runCourierProductType || "Overnight"
  );
  const [serviceType, setServiceType] = useState(
    courierSettings.runCourierServiceType || "Overnight"
  );
  const [codAmount, setCodAmount] = useState(0);
  const codManual = useRef(false);
  const [weight, setWeight] = useState(0.5);
  const [pieces, setPieces] = useState(1);
  const [remarks, setRemarks] = useState(
    courierSettings.shipperRemarks ||
      "Call customer before delivery. Do not leave parcel unattended."
  );
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [allowWithoutAdvance, setAllowWithoutAdvance] = useState(false);
  /**
   * When on (default), keep the selected courier (Leopards) — fail clearly if it cannot
   * cover the city. Untick only when you want auto-switch to M&P / Trax / TCS.
   */
  const [lockCourier, setLockCourier] = useState(true);
  /** When off (default), never book PostEx from this Run Courier form — keep the two flows separate. */
  const [allowPostexFallback, setAllowPostexFallback] = useState(false);
  const [coverageNote, setCoverageNote] = useState("");

  const advanceUnpaid = isCodAdvanceUnpaid(order);
  const advanceRequired = Math.max(0, roundRupees(Number(order?.payment?.advanceRequired) || 0));

  const originCity = useMemo(
    () =>
      String(
        courierSettings.runCourierOriginCity || courierSettings.originCity || "Gujranwala"
      ).trim(),
    [courierSettings.runCourierOriginCity, courierSettings.originCity]
  );

  useEffect(() => {
    fetch("/api/runcourier/carriers", { credentials: "include" })
      .then((r) => r.json())
      .then((json) => {
        if (Array.isArray(json.carriers) && json.carriers.length) {
          setCarriers(json.carriers);
          // Keep Leopards selected after portal list loads (avoid falling onto Trax/Auto).
          setSelectedApi((prev) =>
            pickRunCourierSelectApi(
              prev ||
                courierSettings.runCourierDefaultApi ||
                order?.runCourierApi ||
                RUN_COURIER_DEFAULT_API,
              json.carriers
            )
          );
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on mount; order sync is below
  }, []);

  useEffect(() => {
    let cancelled = false;
    setCitiesLoading(true);
    fetch("/api/runcourier/carriers?type=cities", { credentials: "include" })
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return;
        if (Array.isArray(json.cities)) setCities(json.cities);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setCitiesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!order) return;
    if (!codManual.current) {
      setCodAmount(defaultCod(order, orderTotal));
    }
    setPieces(order.items?.length || 1);
    const grams = Number(order.pricing?.totalWeightGrams) || 0;
    const weightKg = grams > 0 ? Math.round((grams / 1000) * 100) / 100 : 0.5;
    setWeight(Math.max(0.5, weightKg));
    // Prefer Settings / Leopards default — never re-open a prior Trax booking as the Select API
    // when the admin clicked "Book / Re-book with Leopards".
    setSelectedApi(
      pickRunCourierSelectApi(
        courierSettings.runCourierDefaultApi || RUN_COURIER_DEFAULT_API || order?.runCourierApi,
        carriers
      )
    );
    setLockCourier(true);
    setCityName(String(order?.shippingAddress?.city || "").trim());
  }, [order, orderTotal, courierSettings.runCourierDefaultApi, order?.runCourierApi, carriers]);

  // Live city audit + per-courier coverage whenever destination/origin/courier changes.
  // Never silently rewrite Select API (that was flipping Leopards → M&P on Haveli Lakha).
  // Advise only; admin must pick another courier themselves, or untick lock and book for server fallback.
  useEffect(() => {
    const dest = String(cityName || "").trim();
    if (!dest) {
      setCityAudit(null);
      setCoverageNote("");
      return;
    }
    const t = setTimeout(() => {
      const currentApi = pickRunCourierSelectApi(selectedApi, carriers);
      const qs = new URLSearchParams({
        destination: dest,
        origin: originCity,
        selectedApi: currentApi,
      });
      fetch(`/api/runcourier/city-audit?${qs}`, { credentials: "include" })
        .then((r) => r.json())
        .then((json) => {
          if (!json?.success) {
            setCityAudit(null);
            return;
          }
          setCityAudit(json);
          const cov = json.coverage;
          if (!cov) {
            setCoverageNote("");
            return;
          }
          if (cov.selectedCovers === true) {
            setCoverageNote("");
            return;
          }
          if (cov.selectedCovers === false && cov.suggestedApi) {
            const next = pickRunCourierSelectApi(cov.suggestedApi, carriers);
            const prevLabel = runCourierApiLabel(currentApi);
            const nextLabel = runCourierApiLabel(next);
            if (next && next !== currentApi) {
              setCoverageNote(
                lockCourier
                  ? `${prevLabel} may not list this city. ${nextLabel} does${
                      cov.suggestedCity ? ` (${cov.suggestedCity})` : ""
                    }. Stay on ${prevLabel} to book it, or pick ${nextLabel} above.`
                  : `${prevLabel} may not list this city. Suggested: ${nextLabel}${
                      cov.suggestedCity ? ` (${cov.suggestedCity})` : ""
                    }. Pick it above to switch — Select API was left on ${prevLabel}.`
              );
            } else {
              setCoverageNote(
                `${runCourierApiLabel(currentApi)} may not list this city on Run Courier.`
              );
            }
            return;
          }
          setCoverageNote("");
        })
        .catch(() => setCityAudit(null));
    }, 280);
    return () => clearTimeout(t);
  }, [cityName, originCity, selectedApi, carriers, lockCourier]);

  // Once per order, snap free-text order city to the exact GetCitiesList name.
  const snappedRef = useRef("");
  useEffect(() => {
    const orderKey = String(order?.id || order?._id || "");
    if (!orderKey || !cityAudit?.destination?.ok || !cityAudit.destination.matched) return;
    if (snappedRef.current === orderKey) return;
    if (cityAudit.destination.matched !== cityName) {
      setCityName(cityAudit.destination.matched);
    }
    snappedRef.current = orderKey;
  }, [cityAudit, cityName, order?.id, order?._id]);

  async function handleBook() {
    if (!order) return;
    const dest = String(cityName || "").trim();
    if (!dest) {
      setError("Select a destination city from the Run Courier list.");
      toast.error("Destination city required");
      return;
    }
    if (cityAudit && cityAudit.destination && cityAudit.destination.ok === false) {
      const tips = (cityAudit.destination.candidates || []).slice(0, 3).join(", ");
      const msg = tips
        ? `City "${dest}" is not in Run Courier list. Try: ${tips}`
        : `City "${dest}" is not in the Run Courier availability list.`;
      setError(msg);
      toast.error(msg);
      return;
    }
    if (advanceUnpaid && !allowWithoutAdvance) {
      const msg = `COD advance of ${formatAdminPrice(advanceRequired)} is unpaid. Tick "Book without advance" to ship anyway, or mark advance received first.`;
      setError(msg);
      toast.error(msg);
      return;
    }
    setBooking(true);
    setError("");
    setSuccess("");
    try {
      const cod = Math.max(0, Math.round(Number(codAmount) || 0));
      const sendBody = {
          orderId: order.id || order._id,
          rebook,
          selectedApi: pickRunCourierSelectApi(selectedApi, carriers),
          lockCourier,
          allowCourierFallback: !lockCourier,
          allowPostexFallback,
          productType,
          serviceType,
          codAmount: cod,
          weight,
          pieces,
          remarks,
          cityName: dest,
          paymentMethod: cod > 0 ? "COD" : "Prepaid",
          allowWithoutAdvance: advanceUnpaid && allowWithoutAdvance,
        };
      const send = (b) =>
        fetch("/api/runcourier/create-shipment", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(b),
        }).then((r) => r.json());
      let data = await send(sendBody);
      if (!data.success && data.code === "COD_AMOUNT_MISMATCH") {
        const due = Math.round(Number(data.due) || 0);
        const proceed = window.confirm(
          `${data.error}\n\nOK = book with Rs. ${Number(data.requested || 0).toLocaleString()} on purpose.\n` +
            `Cancel = change the amount to Rs. ${due.toLocaleString()} and check again.`
        );
        if (!proceed) {
          codManual.current = false;
          setCodAmount(due);
          setError(`Amount changed to Rs. ${due.toLocaleString()} (order total minus advance). Check it and book again.`);
          return;
        }
        data = await send({ ...sendBody, confirmCodDifference: true });
      }
      if (!data.success) {
        const covered = Array.isArray(data.coveredBy) && data.coveredBy.length
          ? ` Also covers: ${data.coveredBy.map((c) => c.title || c).join(", ")}.`
          : "";
        setError(`${data.error || "Booking failed"}${covered}`);
        toast.error(data.error || "Run Courier booking failed");
        return;
      }
      if (data.postexFallback) {
        toast(
          `Run Courier cannot deliver this lane — booked PostEx${
            data.postexFallback.matchedCity ? ` (${data.postexFallback.matchedCity})` : ""
          }`
        );
      } else if (data.autoFallback?.from && data.autoFallback?.to) {
        toast(
          `Courier auto-switched ${data.autoFallback.from} → ${data.autoFallback.to} for ${data.autoFallback.city || dest}`
        );
      }
      const via = data.postexFallback
        ? "Postex"
        : data.courier ||
          runCourierApiLabel(data.selectedApi) ||
          "Leopards";
      setSuccess(`Booked with ${via}! Tracking: ${data.trackingNumber}`);
      toast.success(`Booked with ${via}: ${data.trackingNumber}`);
      if (data.trackingEmail === "sent") {
        toast.success("Tracking email sent to customer");
      } else if (data.trackingEmail === "failed") {
        toast.error(data.trackingEmailError || "Tracking email failed — check RESEND_API_KEY on admin");
      } else if (data.trackingEmail === "skipped") {
        toast(data.trackingEmailError || "No customer email — tracking email skipped");
      }
      // Auto-download airbill PDF on book (same as PostEx).
      const orderId = order.id || order._id;
      const tn = String(data.trackingNumber || "").trim();
      let downloaded = false;
      const rawPdf = String(data.labelPdfBase64 || "").replace(/^data:application\/pdf;base64,/, "");
      if (rawPdf) {
        try {
          const binary = atob(rawPdf);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
          const blob = new Blob([bytes], { type: "application/pdf" });
          const blobUrl = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = blobUrl;
          a.rel = "noopener";
          a.download = `${data.postexFallback ? "postex" : "runcourier"}-airbill-${tn || "shipment"}.pdf`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
          downloaded = true;
        } catch {
          downloaded = false;
        }
      }
      if (!downloaded && (tn || orderId)) {
        try {
          if (data.postexFallback) {
            // PostEx fallback — never hit /api/runcourier/label (stale Leopard invoice).
            window.open(
              `/api/postex/label?trackingNumber=${encodeURIComponent(tn)}&orderId=${encodeURIComponent(orderId)}&download=1`,
              "_blank",
              "noopener,noreferrer"
            );
            downloaded = true;
          } else {
            const { downloadRunCourierLabelPdf } = await import("@/lib/downloadRunCourierLabelPdf");
            await downloadRunCourierLabelPdf({ orderId, trackingNumber: tn });
            downloaded = true;
          }
        } catch {
          downloaded = false;
        }
      }
      if (downloaded) toast.success("Airbill PDF downloaded");
      else if (!data.hasLabel && !data.label) {
        toast("Booked — airbill not ready yet. Use Download Label when available.");
      }
      onBooked?.(data);
    } catch {
      setError("Network error");
      toast.error("Network error");
    } finally {
      setBooking(false);
    }
  }

  const inputStyle = {
    width: "100%",
    padding: "6px 8px",
    border: "1px solid #E5E7EB",
    borderRadius: 6,
    fontSize: 13,
    background: "#fff",
    color: "#111827",
  };
  const labelStyle = {
    fontSize: 11,
    fontWeight: 600,
    display: "block",
    marginBottom: 2,
    color: "#374151",
  };

  const destOk = cityAudit?.destination?.ok;
  const originOk = cityAudit?.origin?.ok;
  const auditReady = cityAudit && destOk !== null;

  return (
    <div style={{ marginTop: 6 }}>
      {success ? (
        <div
          style={{
            padding: "8px 10px",
            background: "#F0FDF4",
            border: "1px solid #BBF7D0",
            borderRadius: 6,
            color: "#16A34A",
            fontSize: 12,
            marginBottom: 8,
          }}
        >
          {success}
        </div>
      ) : null}
      {error ? (
        <div
          style={{
            padding: "8px 10px",
            background: "#FEF2F2",
            border: "1px solid #FECACA",
            borderRadius: 6,
            color: "#B91C1C",
            fontSize: 12,
            marginBottom: 8,
          }}
        >
          {error}
        </div>
      ) : null}

      <div
        style={{
          background: "#ECFDF5",
          border: "1px solid #A7F3D0",
          borderRadius: 8,
          padding: 10,
        }}
      >
        <h4 style={{ margin: "0 0 8px", fontSize: 13, fontWeight: 700, color: "#065F46" }}>
          Review Run Courier Shipment{rebook ? " (Re-book)" : ""}
        </h4>

        <div
          style={{
            background: "#fff",
            border: "1px solid #E5E7EB",
            borderRadius: 6,
            padding: "8px 10px",
            marginBottom: 8,
            fontSize: 12,
            color: "#374151",
            lineHeight: 1.35,
          }}
        >
          <div>
            <strong>Customer:</strong> {order?.shippingAddress?.name || order?.customer?.name} ·{" "}
            <strong>Phone:</strong> {order?.shippingAddress?.phone || order?.customer?.phone}
          </div>
          <div>
            <strong>Address:</strong> {order?.shippingAddress?.street}
          </div>
        </div>

        {/* City audit from live GetCitiesList */}
        <div
          style={{
            background: destOk === false ? "#FEF2F2" : destOk ? "#F0FDF4" : "#F8FAFC",
            border: `1px solid ${destOk === false ? "#FECACA" : destOk ? "#BBF7D0" : "#E2E8F0"}`,
            borderRadius: 6,
            padding: "8px 10px",
            marginBottom: 8,
            fontSize: 12,
          }}
        >
          <div style={{ fontWeight: 700, marginBottom: 4, color: "#065F46" }}>
            City audit (Run Courier availability list)
            {citiesLoading ? " · loading…" : cities.length ? ` · ${cities.length} cities` : ""}
          </div>
          <div style={{ color: "#374151", marginBottom: 6 }}>
            Origin: <strong>{originCity}</strong>
            {auditReady && originOk === false ? (
              <span style={{ color: "#B91C1C" }}> — not in list</span>
            ) : auditReady && originOk ? (
              <span style={{ color: "#16A34A" }}>
                {" "}
                → {cityAudit.origin.matched || originCity} ✓
              </span>
            ) : null}
            {" · "}
            Destination:{" "}
            {auditReady && destOk === false ? (
              <span style={{ color: "#B91C1C" }}>
                <strong>{cityName}</strong> not in courier list
              </span>
            ) : auditReady && destOk ? (
              <span style={{ color: "#16A34A" }}>
                <strong>{cityAudit.destination.matched || cityName}</strong> ✓
              </span>
            ) : (
              <strong>{cityName || "—"}</strong>
            )}
          </div>
          {destOk === false && (cityAudit?.destination?.candidates || []).length > 0 ? (
            <div style={{ marginBottom: 6, color: "#9A3412" }}>
              Suggestions:{" "}
              {cityAudit.destination.candidates.slice(0, 6).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCityName(c)}
                  style={{
                    marginRight: 4,
                    marginBottom: 2,
                    border: "1px solid #FDBA74",
                    background: "#FFF7ED",
                    borderRadius: 4,
                    padding: "2px 6px",
                    fontSize: 11,
                    cursor: "pointer",
                    color: "#9A3412",
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
          ) : null}
          <label style={labelStyle}>Destination city (from courier API) *</label>
          <RunCourierCitySelect
            cities={cities}
            value={cityName}
            onChange={setCityName}
            placeholder={citiesLoading ? "Loading cities…" : "Search Run Courier city…"}
            disabled={citiesLoading && !cities.length}
          />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
          <div style={{ gridColumn: "1 / -1" }}>
            <label style={labelStyle}>Select API (courier company) *</label>
            <select
              value={pickRunCourierSelectApi(selectedApi, carriers)}
              onChange={(e) => {
                setSelectedApi(e.target.value);
                setCoverageNote("");
              }}
              style={inputStyle}
            >
              {carriers.map((c) => (
                <option key={c} value={c}>
                  {runCourierApiLabel(c)}
                </option>
              ))}
            </select>
            {coverageNote ? (
              <p style={{ margin: "6px 0 0", fontSize: 12, color: "#B45309" }}>{coverageNote}</p>
            ) : null}
            <label
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 8,
                marginTop: 8,
                fontSize: 12,
                color: "#475569",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={lockCourier}
                onChange={(e) => setLockCourier(e.target.checked)}
                style={{ marginTop: 2 }}
              />
              <span>
                Lock to this courier only (on by default) — keep Leopards / your Select API.
                Untick only if you want auto-switch to M&amp;P / Trax / TCS when the city is missing.
              </span>
            </label>
            <label
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 8,
                marginTop: 8,
                fontSize: 12,
                color: "#475569",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={allowPostexFallback}
                onChange={(e) => setAllowPostexFallback(e.target.checked)}
                style={{ marginTop: 2 }}
              />
              <span>
                Allow PostEx if Run Courier can’t deliver this city (tracking and label will show
                PostEx, not Run Courier). Leave off to keep Run Courier and PostEx separate — use
                the PostEx section above when you want PostEx.
              </span>
            </label>
          </div>

          <div>
            <label style={labelStyle}>Product type</label>
            <select value={productType} onChange={(e) => setProductType(e.target.value)} style={inputStyle}>
              {RUN_COURIER_PRODUCT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={labelStyle}>Service type</label>
            <select value={serviceType} onChange={(e) => setServiceType(e.target.value)} style={inputStyle}>
              {RUN_COURIER_SERVICE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={labelStyle}>Pieces</label>
            <input
              type="number"
              min={1}
              value={pieces}
              onChange={(e) => setPieces(Math.max(1, Number(e.target.value) || 1))}
              style={inputStyle}
            />
          </div>

          <div>
            <label style={labelStyle}>COD Amount (Rs.)</label>
            <input
              type="number"
              min={0}
              step={1}
              value={codAmount}
              onChange={(e) => {
                codManual.current = true;
                setCodAmount(Math.max(0, Math.round(Number(e.target.value) || 0)));
              }}
              style={inputStyle}
            />
          </div>

          <div>
            <label style={labelStyle}>Weight (kg)</label>
            <input
              type="number"
              min={0.5}
              step={0.1}
              value={weight}
              onChange={(e) => setWeight(Number(e.target.value))}
              style={inputStyle}
            />
          </div>

          <div style={{ gridColumn: "1 / -1" }}>
            <label style={labelStyle}>Remarks</label>
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              style={{ ...inputStyle, resize: "vertical", minHeight: 52 }}
            />
          </div>
        </div>

        {advanceUnpaid ? (
          <div
            style={{
              marginTop: 10,
              padding: "8px 10px",
              background: "#FFF7ED",
              border: "1px solid #FDBA74",
              borderRadius: 6,
              fontSize: 12,
              color: "#9A3412",
            }}
          >
            <div style={{ marginBottom: 6 }}>
              COD advance unpaid: <strong>{formatAdminPrice(advanceRequired)}</strong>
            </div>
            <label style={{ display: "flex", alignItems: "flex-start", gap: 8, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={allowWithoutAdvance}
                onChange={(e) => setAllowWithoutAdvance(e.target.checked)}
                style={{ marginTop: 2 }}
              />
              <span>
                Book without advance — I collected it manually / will handle it outside the system
              </span>
            </label>
          </div>
        ) : null}

        <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
          <button
            type="button"
            disabled={
              booking || !selectedApi || destOk === false || (advanceUnpaid && !allowWithoutAdvance)
            }
            onClick={handleBook}
            style={{
              background:
                booking || destOk === false || (advanceUnpaid && !allowWithoutAdvance)
                  ? "#9CA3AF"
                  : "#059669",
              color: "#fff",
              border: "none",
              borderRadius: 6,
              padding: "8px 14px",
              fontWeight: 700,
              fontSize: 13,
              cursor:
                booking
                  ? "wait"
                  : destOk === false || (advanceUnpaid && !allowWithoutAdvance)
                    ? "not-allowed"
                    : "pointer",
            }}
          >
            {booking
              ? "Booking…"
              : rebook
                ? `Re-book with ${runCourierApiLabel(selectedApi) || "Leopards"}`
                : `Book with ${runCourierApiLabel(selectedApi) || "Leopards"}`}
          </button>
          {onCancelForm ? (
            <button
              type="button"
              onClick={onCancelForm}
              style={{
                background: "#fff",
                border: "1px solid #D1D5DB",
                borderRadius: 6,
                padding: "8px 14px",
                fontWeight: 600,
                fontSize: 13,
              }}
            >
              Cancel
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
