import type { CSSProperties } from "react";
import { TIERS, type TierId } from "@/lib/tiers";

const ORDER = Object.keys(TIERS) as TierId[];
/** Rest positions of the absorption lines, in % of the bar. */
const LINES = [12, 20, 38, 46];
const MAX_SHIFT = 22;

/**
 * The reveal's spectrum: dark absorption lines slide toward red as the answer gets rarer
 * (docs/design-system/components/SpectrumMeter). A miss stays at rest.
 */
export function SpectrumMeter({ tier }: { tier: TierId | null }) {
  const shift = tier
    ? (ORDER.indexOf(tier) / (ORDER.length - 1)) * MAX_SHIFT
    : 0;

  return (
    <div
      role="img"
      aria-label={`Spectrum: ${tier ? `${TIERS[tier].name} shift` : "no shift"}`}
    >
      <div
        className="relative h-10 overflow-hidden rounded-full"
        style={{
          background: `linear-gradient(90deg, ${ORDER.map((id) => `var(--tier-${id})`).join(", ")})`,
        }}
      >
        <div
          className="spectrum-shift absolute inset-0"
          style={{ "--shift": `${shift}%` } as CSSProperties}
        >
          {LINES.map((left) => (
            <span
              key={left}
              className="absolute inset-y-0 w-[3px] bg-sky-0"
              style={{ left: `${left}%` }}
            />
          ))}
        </div>
      </div>
      {/* Where the lines sit at rest, so the shift is visible. */}
      <div className="relative h-1.5">
        {LINES.map((left) => (
          <span
            key={left}
            className="absolute top-0.5 h-1 w-[3px] bg-ink-faint"
            style={{ left: `${left}%` }}
          />
        ))}
      </div>
    </div>
  );
}
