"use client";

import { Component, Suspense, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { CarStageScene } from "@/components/store/CarStageScene";

const LostRoadScene3D = dynamic(() => import("@/components/store/LostRoadScene3D"), {
  ssr: false,
  loading: () => <CarStageScene size="xl" caption="" className="lrx-fallback" />,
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
      const gl =
        c.getContext("webgl2", { failIfMajorPerformanceCaveat: true }) ||
        c.getContext("webgl", { failIfMajorPerformanceCaveat: true });
      setOk(Boolean(gl));
    } catch {
      setOk(false);
    }
  }, []);
  return ok;
}

export function LostRoadExperience({ className = "" }) {
  const allow = useAllowWebGL();
  const fallback = <CarStageScene size="xl" caption="" className="lrx-fallback" />;

  return (
    <div className={`lrx-stage ${className}`.trim()}>
      <div className="lrx-stage__vignette" />
      {allow ? (
        <SceneBoundary fallback={fallback}>
          <Suspense fallback={fallback}>
            <LostRoadScene3D />
          </Suspense>
        </SceneBoundary>
      ) : (
        fallback
      )}
    </div>
  );
}

export default LostRoadExperience;
