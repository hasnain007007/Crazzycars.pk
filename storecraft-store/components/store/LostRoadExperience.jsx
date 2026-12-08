"use client";

import { Component, Suspense, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { CarStageScene } from "@/components/store/CarStageScene";

const LostRoadScene3D = dynamic(() => import("@/components/store/LostRoadScene3D"), {
  ssr: false,
  loading: () => null,
});

class SceneBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { err: false };
  }
  static getDerivedStateFromError() {
    return { err: true };
  }
  componentDidCatch() {}
  render() {
    if (this.state.err) return this.props.fallback;
    return this.props.children;
  }
}

function useAllowWebGL() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    try {
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
        setOk(false);
        return;
      }
      if (document.documentElement.getAttribute("data-lite") === "1") {
        setOk(false);
        return;
      }
      const c = document.createElement("canvas");
      // Soft check — do not use failIfMajorPerformanceCaveat (blocks many real GPUs / embedded browsers)
      const gl = c.getContext("webgl2") || c.getContext("webgl");
      setOk(Boolean(gl));
    } catch {
      setOk(false);
    }
  }, []);
  return ok;
}

export function LostRoadExperience({ className = "" }) {
  const allow = useAllowWebGL();
  const [ready, setReady] = useState(false);
  const fallback = (
    <div className={`lrx-fallback${allow ? "" : " lrx-fallback--solo"}`}>
      <CarStageScene size="xl" caption="" />
    </div>
  );

  return (
    <div className={`lrx-stage ${className}`.trim()}>
      <div className="lrx-stage__vignette" aria-hidden="true" />
      <p className="lrx-stage__hint" aria-hidden="true">
        Night drive · move pointer to look
      </p>
      {allow ? (
        <SceneBoundary fallback={fallback}>
          <Suspense fallback={fallback}>
            <LostRoadScene3D onReady={() => setReady(true)} />
          </Suspense>
          {!ready ? fallback : null}
        </SceneBoundary>
      ) : (
        fallback
      )}
    </div>
  );
}

export default LostRoadExperience;
