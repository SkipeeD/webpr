import type { ReactNode } from "react";
import { TIERS, type TierId } from "@/lib/tiers";

type Props = {
  /** null = no signal (a miss). */
  tier: TierId | null;
  points?: ReactNode;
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
        className={`inline-flex min-w-40 -rotate-6 flex-col items-center border-[3px] px-4 pt-2 pb-1.5 text-center ${colour}`}
      >
        <span className="label inline-flex items-center gap-1.5 tracking-[0.18em]">
          {Icon && <Icon size={16} strokeWidth={1.5} aria-hidden="true" />}
          {name}
        </span>
        {points !== undefined && <span className="num-xl">{points}</span>}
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
