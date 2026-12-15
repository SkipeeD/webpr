"use client";

import { type CSSProperties, useEffect, useState } from "react";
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
  const body = useMorph(star);
  const meta = star.meta ?? `${BODY_NAMES[body.kind]} · ${body.mass} M☉`;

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
        key={star.note ? `${star.note}-${star.text}` : "note"}
        className={`${star.note ? `note-${star.note}` : ""} sky-wide:min-w-24 sky-wide:max-w-52 relative z-10 flex max-w-full min-w-20 flex-col items-center gap-0.5 border border-sky-1 bg-paper px-2 pt-1.5 pb-1 text-center text-paper-ink md:px-3.5 ${shadow} ${star.nameOnly ? "invisible" : ""}`}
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
          className={`hand-md swap-in max-w-full leading-6 break-words ${
            // A long word would break in two in a phone's narrow column.
            star.text?.split(" ").some((word) => word.length > 7)
              ? "max-sm:text-lg!"
              : ""
          }`}
        >
          {star.text || (star.typing ? "" : "·")}
          {star.typing && <span className="caret" aria-hidden="true" />}
        </span>
      </div>

      <div className="player-body relative">
        <div
          className="body-scale absolute inset-0"
          style={{
            transform: `scale(${body.size / BOX})`,
            transitionDelay: `${growDelayMs}ms`,
          }}
        >
          {star.inBlast && (
            <span className="absolute -inset-[6%] rounded-full border-[1.5px] border-dashed border-accent" />
          )}
          <LifeStage kind={body.kind} mass={body.mass} fx={body.fx} />
          {star.fx === "hit" && (
            <>
              <span aria-hidden="true" className="sky-shell" />
              <span aria-hidden="true" className="sky-shell sky-shell-late" />
            </>
          )}
        </div>
        {star.fx === "hit" && (
          <span
            aria-hidden="true"
            className="sky-minus num-sm pointer-events-none absolute top-[10%] left-1/2 text-xl whitespace-nowrap text-accent opacity-0"
          >
            −1 life
          </span>
        )}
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

/** When a burst starts to collapse, and how long until it is smallest (.star-collapse). */
const COLLAPSE_AT = 2200;
const SMALLEST_AT = 720;

/**
 * A star that bursts goes on to collapse and come back as its next stage. The new picture goes
 * in while the star is a point, so it reads as one movement.
 */
function useMorph({ kind, mass, size, fx, then }: StarState) {
  const id = then ? `${then.kind}-${then.mass}` : "";
  const [at, setAt] = useState({ id: "", step: 0 });
  // Forgotten once the burst is over, so the next one starts from the beginning.
  if (!id && at.id) setAt({ id: "", step: 0 });

  useEffect(() => {
    if (!id) return;
    const collapse = setTimeout(() => setAt({ id, step: 1 }), COLLAPSE_AT);
    const reborn = setTimeout(
      () => setAt({ id, step: 2 }),
      COLLAPSE_AT + SMALLEST_AT,
    );
    return () => {
      clearTimeout(collapse);
      clearTimeout(reborn);
    };
  }, [id]);

  const step = id && at.id === id ? at.step : 0;
  return {
    ...(then && step === 2 ? then : { kind, mass, size }),
    fx: step > 0 ? ("collapse" as const) : fx,
  };
}

/** The star's body: one element that moves. Only the picture inside it ever changes. */
function LifeStage({
  kind,
  mass,
  fx,
}: {
  kind: BodyKind;
  mass: number;
  fx: StarState["fx"];
}) {
  return (
    <div
      className={`star-motion ${fx ? `star-${fx}` : "star-breathe"} size-full`}
    >
      <div key={kind} className="body-in size-full">
        <CelestialBody kind={kind} mass={mass} />
      </div>
    </div>
  );
}
