"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { CarStageScene } from "@/components/store/CarStageScene";

const LostRoadScene3D = dynamic(() => import("@/components/store/LostRoadScene3D"), {
  ssr: false,
  loading: () => <div className="lrs3d lrs3d--boot" aria-hidden="true" />,
});

/**
 * Full-bleed interactive 3D miss-page hero with glass content overlay.
 * Falls back to CSS CarStageScene when WebGL / reduced-motion / lite mode.
 */
export function LostRoadExperience({
  eyebrow,
  title,
  blurb,
  children,
  caption = "Drag to look around · Tap the car to hop",
}) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const onReady = useCallback(() => setReady(true), []);
  const onError = useCallback(() => setFailed(true), []);

  useEffect(() => {
    if (ready || failed) return undefined;
    const id = window.setTimeout(() => setFailed(true), 5000);
    return () => window.clearTimeout(id);
  }, [ready, failed]);

  const showFallback = failed || !ready;

  return (
    <div className="lrx">
      <div className="lrx__stage">
        {!failed ? (
          <LostRoadScene3D
            className={`lrx__canvas${ready ? " lrx__canvas--ready" : ""}`}
            onReady={onReady}
            onError={onError}
          />
        ) : null}
        {showFallback ? (
          <div className={`lrx__fallback${ready && !failed ? " lrx__fallback--hide" : ""}`}>
            <CarStageScene size="lg" caption="" />
          </div>
        ) : null}
        <div className="lrx__vignette" aria-hidden="true" />
        <p className="lrx__hint">{caption}</p>
      </div>

      <div className="lrx__panel">
        {eyebrow ? <p className="lrx__eyebrow">{eyebrow}</p> : null}
        <h1 className="lrx__title">{title}</h1>
        {blurb ? <p className="lrx__blurb">{blurb}</p> : null}
        <div className="lrx__body">{children}</div>
      </div>
    </div>
  );
}

export default LostRoadExperience;
