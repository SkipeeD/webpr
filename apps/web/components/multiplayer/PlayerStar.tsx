import type { CSSProperties } from "react";
import { BODY_NAMES, CelestialBody, type BodyKind } from "./CelestialBody";

export type Player = {
  name: string;
  you?: boolean;
  /** Position on the field, in % of the screen (desktop). */
  x: number;
  y: number;
  kind: BodyKind;
  /** Solar masses. */
  mass: number;
  /** Rendered size of the body in px (desktop). */
  size: number;
  /** Small printed line on the note: "typing…", "logged", "Galaxy · +4 M☉". */
  label: string;
  /** What they wrote. Empty while thinking. */
  text?: string;
  typing?: boolean;
  /** Caption under the name. Defaults to "<body> · <mass> M☉". */
  meta?: string;
  tone?: "live" | "done" | "hit" | "lead";
  /** Dashed ring: this star is caught in the supernova blast. */
  inBlast?: boolean;
  dim?: boolean;
  tilt?: number;
};

const LABEL: Record<NonNullable<Player["tone"]>, string> = {
  live: "text-paper-accent",
  done: "text-paper-label",
  hit: "text-paper-accent",
  lead: "text-tier-interstellar-paper",
};

const META: Record<NonNullable<Player["tone"]>, string> = {
  live: "text-ink-faint",
  done: "text-ink-faint",
  hit: "text-accent-strong",
  lead: "text-ink",
};

/**
 * One player in an observatory: the logbook note with what they're writing, their star at its
 * current life stage, their name and mass. Absolutely placed on desktop, in a grid on phones.
 */
export function PlayerStar({ p }: { p: Player }) {
  const tone = p.tone ?? "done";
  const shadow = p.you
    ? "note-you"
    : tone === "lead"
      ? "note-lead"
      : tone === "hit"
        ? "note-hit"
        : "note-plain";
  const meta = p.meta ?? `${BODY_NAMES[p.kind]} · ${p.mass} M☉`;

  return (
    <li
      className={`player-star flex flex-col items-center gap-1.5 ${p.dim ? "opacity-70" : ""}`}
      style={
        {
          "--x": `${p.x}%`,
          "--y": `${p.y}%`,
          "--size": `${p.size}px`,
        } as CSSProperties
      }
    >
      <div
        className={`flex min-w-24 flex-col items-center gap-0.5 border border-sky-1 bg-paper px-3.5 pt-1.5 pb-1 text-paper-ink ${shadow}`}
        style={{ transform: `rotate(${p.tilt ?? 0}deg)` }}
      >
        <span className={`num-xs tracking-[0.1em] ${LABEL[tone]}`}>
          {p.label}
        </span>
        <span className="hand-md whitespace-nowrap">
          {p.text || (p.typing ? "" : "·")}
          {p.typing && <span className="caret" aria-hidden="true" />}
        </span>
      </div>

      <div className="player-body relative">
        {p.inBlast && (
          <span className="absolute -inset-[6%] rounded-full border-[1.5px] border-dashed border-accent" />
        )}
        <CelestialBody kind={p.kind} mass={p.mass} />
      </div>

      <span
        className={`text-base leading-5 font-bold ${p.you ? "text-accent" : "text-ink"}`}
      >
        {p.name}
      </span>
      <span className={`num-xs text-center ${META[tone]}`}>{meta}</span>
    </li>
  );
}
