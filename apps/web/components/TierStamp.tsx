import { formatPoints } from "@/lib/format";
import { TIERS, type TierId } from "@/lib/tiers";

type Props = {
  /** null = no signal (a miss). */
  tier: TierId | null;
  points?: number;
  size?: "sm" | "lg";
};

/** Rubber stamp on logbook paper: tier icon + name (+ points on the reveal). Never colour alone. */
export function TierStamp({ tier, points, size = "sm" }: Props) {
  const t = tier ? TIERS[tier] : null;
  const colour = t ? t.paper : "text-paper-ink-faint border-paper-ink-faint";
  const name = t ? t.name : "No signal";
  const Icon = t?.icon;

  if (size === "lg") {
    return (
      <div
        className={`inline-flex -rotate-[10deg] flex-col items-center border-[3px] px-3.5 py-2 text-center ${colour}`}
      >
        <span className="label inline-flex items-center gap-1.5 tracking-[0.18em]">
          {Icon && <Icon size={14} strokeWidth={1.5} aria-hidden="true" />}
          {name}
        </span>
        {points !== undefined && (
          <span className="num-lg mt-1">{formatPoints(points)}</span>
        )}
      </div>
    );
  }

  return (
    <span
      className={`label inline-flex -rotate-3 items-center gap-1 justify-self-start border-2 px-2 py-0.5 ${colour}`}
    >
      {Icon && <Icon size={12} strokeWidth={1.5} aria-hidden="true" />}
      {name}
    </span>
  );
}
