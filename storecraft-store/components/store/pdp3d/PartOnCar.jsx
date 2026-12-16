"use client";

import { useCallback, useMemo, useState } from "react";
import { ALL_SPOTS, CAR_GLOWS, CAR_PAINTS, carPartFor } from "@/lib/car3d/parts";
import { useLoadWhenSeen, useShowcar } from "@/components/store/car3d/useShowcar";

/**
 * "Where it goes on the car": our 3D show car, turned to the place this product is fitted.
 * Starts as a small still picture. Desktop: the live car loads when this scrolls into view.
 * Phones: only when the shopper taps it, so nobody pays for data they did not ask for.
 * Shows nothing when we cannot tell the place from the product name.
 */
export default function PartOnCar({ product }) {
  const id = carPartFor(product);
  const spot = useMemo(() => ALL_SPOTS.find((s) => s.id === id) || null, [id]);
  const [whole, setWhole] = useState(false);
  const [paint, setPaint] = useState(CAR_PAINTS[0].id);
  const [glow, setGlow] = useState(CAR_GLOWS[0].id);
  // Body kits change the whole car, so the wing goes on too.
  const kit = /\bbody ?kit\b/i.test(product?.name || "");

  const onReady = useCallback(
    (api) => {
      if (!id) return;
      api.focus(id);
      if (kit) api.fit(["splitter", "spoiler"]);
    },
    [id, kit]
  );
  const { canvasRef, stageRef, apiRef, status, load } = useShowcar({ start: "tap", onReady, homeZoom: 0.8 });
  const ready = status === "ready";

  useLoadWhenSeen(stageRef, load);

  if (!spot) return null;
  const view = (all) => {
    setWhole(all);
    apiRef.current?.focus(all ? null : id);
  };

  return (
    <section className="ponc" aria-labelledby="ponc-h">
      <div className="ponc__head">
        <h2 id="ponc-h">Where it goes</h2>
        <p>{spot.place}</p>
      </div>
      <div ref={stageRef} className="ponc__stage" data-status={status}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/hero/part-${spot.id}.webp`} alt={`3D show car turned to the ${spot.place.toLowerCase()}`} width={960} height={600} loading="lazy" decoding="async" className="ponc__still" draggable={false} />
        <canvas ref={canvasRef} className="ponc__canvas" aria-hidden />
        {status === "idle" || status === "loading" ? (
          <button type="button" className="ponc__go" onClick={load} disabled={status === "loading"}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
              <path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3ZM4 7.5l8 4.5 8-4.5M12 12v9" />
            </svg>
            {status === "loading" ? "Loading the car…" : "Turn it in 3D"}
          </button>
        ) : null}
      </div>
      {ready ? (
        <div className="ponc__bar">
          <div className="ponc__views" role="group" aria-label="View">
            <button type="button" aria-pressed={!whole} onClick={() => view(false)}>
              {spot.place}
            </button>
            <button type="button" aria-pressed={whole} onClick={() => view(true)}>
              Whole car
            </button>
          </div>
          <div className="ponc__colours" role="group" aria-label="Paint">
            {CAR_PAINTS.map((c) => (
              <button key={c.id} type="button" className="h3d-swatch" aria-label={`Paint: ${c.label}`} aria-pressed={paint === c.id} onClick={() => { setPaint(c.id); apiRef.current?.setPaint(c.id); }}>
                <span style={{ background: c.hex }} />
              </button>
            ))}
            <i aria-hidden />
            {CAR_GLOWS.map((c) => (
              <button key={c.id} type="button" className="h3d-swatch" aria-label={`LED: ${c.label}`} aria-pressed={glow === c.id} onClick={() => { setGlow(c.id); apiRef.current?.setGlow(c.id); }}>
                <span style={{ background: c.hex }} />
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <p className="ponc__note">
        A show car, only to point out the place. Your part is made for the car named in the title and looks like the photos.
        <span>
          {" "}
          3D car based on “Car Concept” by Eric Chadwick, Darmstadt Graphics Group,{" "}
          <a href="https://creativecommons.org/licenses/by/4.0/" rel="noopener nofollow license" target="_blank">
            CC BY 4.0
          </a>
          , modified.
        </span>
      </p>
    </section>
  );
}
