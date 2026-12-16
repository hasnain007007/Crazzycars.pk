"use client";

import { useCallback } from "react";
import { useLoadWhenSeen, useShowcar } from "@/components/store/car3d/useShowcar";

/** Category banner: the show car turned to this category's part. Phones keep the still picture. */
export default function CategoryCar({ spot, alt }) {
  const onReady = useCallback((api) => api.focus(spot), [spot]);
  const { canvasRef, stageRef, status, load } = useShowcar({ start: "tap", onReady });
  useLoadWhenSeen(stageRef, load);
  return (
    <div ref={stageRef} className="cat-hero__car" data-status={status}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/hero/civic-part-${spot}.webp`} alt={alt} width={960} height={600} fetchPriority="high" loading="eager" decoding="async" draggable={false} />
      <canvas ref={canvasRef} aria-hidden />
    </div>
  );
}
