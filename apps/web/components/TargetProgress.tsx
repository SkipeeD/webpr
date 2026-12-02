import { TARGETS_PER_SURVEY } from "@/lib/format";
import { TIERS, type TierId } from "@/lib/tiers";

type Props = {
  /** 1-based number of the open target. */
  current: number;
  /** Tiers of the targets already answered, in order. null = no signal. */
  done?: (TierId | null)[];
};

/** Seven dots: answered ones in their tier colour, the open one half-filled. */
export function TargetProgress({ current, done = [] }: Props) {
  return (
    <ol
      aria-label={`Progress: target ${current} of ${TARGETS_PER_SURVEY}`}
      className="flex items-center gap-2.5"
    >
      {Array.from({ length: TARGETS_PER_SURVEY }, (_, i) => {
        const n = i + 1;
        const base = "block size-[18px] rounded-full border-2 box-border";
        let cls: string;
        let label: string;
        if (n < current) {
          const tier = done[i];
          cls = tier ? TIERS[tier].sky : "border-ink-faint";
          label = tier ? TIERS[tier].name : "No signal";
        } else if (n === current) {
          cls =
            "border-accent bg-[linear-gradient(90deg,var(--accent)_50%,transparent_50%)]";
          label = "Now";
        } else {
          cls = "border-ink-faint opacity-60";
          label = "Ahead";
        }
        return (
          <li key={n}>
            <span
              className={`${base} ${cls}`}
              title={`Target ${n}: ${label}`}
            />
            <span className="sr-only">
              Target {n}: {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
