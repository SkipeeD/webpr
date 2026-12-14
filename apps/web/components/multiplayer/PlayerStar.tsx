"use client";

import { useState, type CSSProperties } from "react";
import type { RoomTier } from "@/lib/room-protocol";
import type { Seat, StarState, Tone } from "@/lib/stargazing";
import { BODY_NAMES, CelestialBody, type BodyKind } from "./CelestialBody";

/** The body is drawn in a fixed box and scaled, so a change of size is a transform, not a layout. */
const BOX = 200;

const LABEL: Record<Tone, string> = {
  live: "text-paper-accent",
  done: "text-paper-label",
  hit: "text-paper-accent",
  lead: "text-tier-interstellar-paper",
};

const META: Record<Tone, string> = {
  live: "text-ink-faint",
  done: "text-ink-faint",
  hit: "text-accent-strong",
  lead: "text-ink",
};

/** Lives a player starts with (LIVES in apps/rooms/src/phases.ts). */
const LIVES = 3;

const TIER_TEXT: Record<RoomTier, string> = {
  orbit: "text-tier-orbit-paper",
  solar: "text-tier-solar-paper",
  interstellar: "text-tier-interstellar-paper",
  nebula: "text-tier-nebula-paper",
  galaxy: "text-tier-galaxy-paper",
  redshift: "text-tier-redshift-paper",
};

const DOT: Record<RoomTier, string> = {
  orbit: "bg-tier-orbit",
  solar: "bg-tier-solar",
  interstellar: "bg-tier-interstellar",
  nebula: "bg-tier-nebula",
  galaxy: "bg-tier-galaxy",
  redshift: "bg-tier-redshift",
};

type Props = {
  seat: Seat;
  star: StarState;
  /** Seat of the black hole that swallows this one, when it does. */
  eatenBy?: Seat;
  /** Delay before a size change, so the winner grows as the loser arrives. */
  growDelayMs?: number;
};

/**
 * One player in the stargazing, in their fixed seat: the logbook note with what they're
 * writing, their star at its current life stage, their name and mass. The star changes in
 * place between phases: a new life stage fades in, a new mass scales smoothly.
 */
export function PlayerStar({ seat, star, eatenBy, growDelayMs = 0 }: Props) {
  const tone = star.tone ?? "done";
  const shadow = seat.you
    ? "note-you"
    : tone === "lead"
      ? "note-lead"
      : tone === "hit"
        ? "note-hit"
        : "note-plain";
  const meta = star.meta ?? `${BODY_NAMES[star.kind]} · ${star.mass} M☉`;

  const vars = {
    "--x": `${seat.x}%`,
    "--y": `${seat.y}%`,
    "--box": `${BOX}px`,
    ...(eatenBy && { "--dx": eatenBy.x - seat.x, "--dy": eatenBy.y - seat.y }),
  } as CSSProperties;

  return (
    <li
      className={`player-star flex min-w-0 flex-col items-center gap-1.5 transition-opacity duration-300 ${star.dim ? "opacity-70" : ""} ${eatenBy ? "swallowed" : ""}`}
      style={vars}
      aria-label={
        eatenBy ? `${seat.name}, swallowed by ${eatenBy.name}` : undefined
      }
    >
      <div
        // Kept in place when empty, so this star stays level with the others.
        className={`sky-wide:min-w-24 sky-wide:max-w-52 flex max-w-full min-w-20 flex-col items-center gap-0.5 border border-sky-1 bg-paper px-2 pt-1.5 pb-1 text-center text-paper-ink md:px-3.5 ${shadow} ${star.nameOnly ? "invisible" : ""}`}
        style={{ transform: `rotate(${seat.tilt}deg)` }}
      >
        <span
          key={`label-${star.label}`}
          className={`num-xs swap-in tracking-[0.1em] ${star.labelTier ? TIER_TEXT[star.labelTier] : LABEL[tone]}`}
        >
          {star.label}
        </span>
        <span
          // One key while typing, so the note doesn't fade again on every keystroke.
          key={star.typing ? "typing" : `text-${star.text ?? ""}`}
          className="hand-md swap-in max-w-full leading-6 break-words"
        >
          {star.text || (star.typing ? "" : "·")}
          {star.typing && <span className="caret" aria-hidden="true" />}
        </span>
      </div>

      <div className="player-body relative">
        <div
          className="body-scale absolute inset-0"
          style={{
            transform: `scale(${star.size / BOX})`,
            transitionDelay: `${growDelayMs}ms`,
          }}
        >
          {star.inBlast && (
            <span className="absolute -inset-[6%] rounded-full border-[1.5px] border-dashed border-accent" />
          )}
          <LifeStage kind={star.kind} mass={star.mass} />
        </div>
      </div>

      <span
        className={`max-w-full truncate text-sm leading-5 font-bold md:text-base ${seat.you ? "text-accent" : "text-ink"}`}
      >
        {seat.name}
      </span>
      {star.dots && (
        <span
          role="img"
          aria-label={`Answers: ${star.dots.map((t) => t ?? "missed").join(", ") || "none"}`}
          className="swap-in flex max-w-24 flex-wrap justify-center gap-1"
        >
          {star.dots.map((tier, i) => (
            <span
              key={i}
              className={`size-2.5 rounded-full ${tier ? DOT[tier] : "border border-ink-faint"}`}
            />
          ))}
        </span>
      )}
      {star.lives !== undefined && (
        <span
          role="img"
          aria-label={`${star.lives} of ${LIVES} lives`}
          className="num-xs tracking-[0.15em] text-accent"
        >
          {"♥".repeat(star.lives)}
          <span className="text-ink-faint">
            {"♡".repeat(LIVES - star.lives)}
          </span>
        </span>
      )}
      {!star.nameOnly && (
        <span
          key={meta}
          className={`player-meta num-xs swap-in text-center ${META[tone]}`}
        >
          {meta}
        </span>
      )}
    </li>
  );
}

/** The star's body. A new life stage grows in while the old one fades out beneath it. */
function LifeStage({ kind, mass }: { kind: BodyKind; mass: number }) {
  const [shown, setShown] = useState({ kind, mass });
  const [leaving, setLeaving] = useState<typeof shown | null>(null);

  // Adjusted during render, so there's never a frame without the old body.
  if (shown.kind !== kind || shown.mass !== mass) {
    if (shown.kind !== kind) setLeaving(shown);
    setShown({ kind, mass });
  }

  return (
    <div className="relative size-full">
      {leaving && leaving.kind !== kind && (
        <div
          key={leaving.kind}
          aria-hidden="true"
          className="body-out absolute inset-0"
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget) setLeaving(null);
          }}
        >
          <CelestialBody kind={leaving.kind} mass={leaving.mass} />
        </div>
      )}
      <div
        key={kind}
        className={`${kind === "supernova" ? "body-burst" : "body-in"} absolute inset-0`}
      >
        {/* The idle motion moves the drawn star as one layer, so its noise isn't redrawn. */}
        <div className={`star-idle star-idle-${kind} size-full`}>
          <CelestialBody kind={kind} mass={mass} />
        </div>
      </div>
    </div>
  );
}
