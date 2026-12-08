import type { CSSProperties } from "react";
import { LY_PER_POINT, MAX_POINTS } from "@/lib/format";

/** Vertical scale on the right edge: how deep the survey has reached, 0 to 14 billion ly. */
export function DepthMeter({
  points,
  from,
  className = "",
}: {
  points: number;
  /** Points before the latest answer. The marker travels from there (on the reveal). */
  from?: number;
  className?: string;
}) {
  const pct = Math.min(100, (points / MAX_POINTS) * 100);
  const travels = from !== undefined && from < points;
  const vars = {
    "--from-scale": travels ? from / points : 1,
    "--from-offset": `${travels ? Math.min(100, (from / MAX_POINTS) * 100) - pct : 0}%`,
  } as CSSProperties;
  const bn = ((points * LY_PER_POINT) / 1e9).toFixed(1);

  return (
    <div
      role="img"
      aria-label={`Depth: ${bn} of 14 billion light-years`}
      className={`pointer-events-none absolute top-14 right-10 bottom-14 hidden gap-2.5 md:flex ${className}`}
    >
      <div
        className="num-xs flex flex-col justify-between text-right text-ink-faint"
        aria-hidden="true"
      >
        <span>0 ly</span>
        <span>5 bn</span>
        <span>10 bn</span>
        <span>14 bn ly</span>
      </div>
      <div className="relative w-0.5 bg-ink-faint" style={vars}>
        <span
          className={`absolute top-0 left-0 w-0.5 origin-top bg-accent ${travels ? "depth-fill" : ""}`}
          style={{ height: `${pct}%` }}
        />
        {/* Full-height carrier, so the marker can travel with a transform. */}
        <span className={`absolute inset-0 ${travels ? "depth-marker" : ""}`}>
          <span
            className="absolute -left-[9px] -mt-0.5 h-1 w-5 bg-accent"
            style={{ top: `${pct}%` }}
          />
        </span>
      </div>
    </div>
  );
}
