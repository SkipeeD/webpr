"use client";

import { animate } from "framer-motion";
import { useEffect, useState } from "react";
import { formatPoints } from "@/lib/format";
import { EASE_ENTRANCE, prefersReducedMotion, REVEAL } from "@/lib/motion";

/** Points counting up at the end of the reveal. `done` jumps to the final value. */
export function CountUp({ points, done }: { points: number; done: boolean }) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (done || points === 0 || prefersReducedMotion()) {
      setValue(points);
      return;
    }
    const controls = animate(0, points, {
      delay: REVEAL.countDelay / 1000,
      duration: REVEAL.count / 1000,
      ease: [...EASE_ENTRANCE],
      onUpdate: (v) => setValue(Math.round(v)),
    });
    return () => controls.stop();
  }, [points, done]);

  return (
    <>
      {/* The reveal is a live region: announce the result once, not every step of the count. */}
      <span aria-hidden="true" data-count>
        {formatPoints(value)}
      </span>
      <span className="sr-only">{formatPoints(points)}</span>
    </>
  );
}
