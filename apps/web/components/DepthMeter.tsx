import { LY_PER_POINT, MAX_POINTS } from "@/lib/format";

/** Vertical scale on the right edge: how deep the survey has reached, 0 to 14 billion ly. */
export function DepthMeter({ points }: { points: number }) {
  const pct = Math.min(100, (points / MAX_POINTS) * 100);
  const bn = ((points * LY_PER_POINT) / 1e9).toFixed(1);

  return (
    <div
      role="img"
      aria-label={`Depth: ${bn} of 14 billion light-years`}
      className="pointer-events-none absolute top-14 right-10 bottom-14 hidden gap-2.5 md:flex"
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
      <div className="relative w-0.5 bg-ink-faint">
        <span
          className="absolute top-0 left-0 w-0.5 bg-accent"
          style={{ height: `${pct}%` }}
        />
        <span
          className="absolute -left-[9px] -mt-0.5 h-1 w-5 bg-accent"
          style={{ top: `${pct}%` }}
        />
      </div>
    </div>
  );
}
