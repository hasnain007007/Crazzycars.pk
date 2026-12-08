"use client";

import { Component, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { CarStageScene } from "@/components/store/CarStageScene";

const LostRoadScene3D = dynamic(() => import("@/components/store/LostRoadScene3D"), {
  ssr: false,
  loading: () => null,
});

class StageBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { crashed: false };
  }
  static getDerivedStateFromError() {
    return { crashed: true };
  }
  componentDidCatch(err) {
    console.warn("[LostRoadStage] 3D stage crashed:", err?.message || err);
  }
  render() {
    if (this.state.crashed) return this.props.fallback;
    return this.props.children;
  }
}

/**
 * Client-only stage island. Never wraps page content — so a WebGL failure
 * cannot take down the miss/404 route into app/error.jsx.
 */
export function LostRoadStage({
  caption = "Drag to look around · Tap the car to hop",
  className = "",
}) {
  const [mounted, setMounted] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const fallback = (
    <div className="lrx__fallback lrx__fallback--solo">
      <CarStageScene size="lg" caption="" />
    </div>
  );

  return (
    <div className={`lrx__stage ${className}`.trim()}>
      {mounted && !failed ? (
        <StageBoundary fallback={fallback}>
          <LostRoadScene3D
            className={`lrx__canvas${ready ? " lrx__canvas--ready" : ""}`}
            onReady={() => setReady(true)}
            onError={() => setFailed(true)}
          />
        </StageBoundary>
      ) : null}
      {!ready || failed || !mounted ? fallback : null}
      <div className="lrx__vignette" aria-hidden="true" />
      <p className="lrx__hint">{caption}</p>
    </div>
  );
}

export default LostRoadStage;
