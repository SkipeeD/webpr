import type { ReactNode } from "react";
import { Overline } from "@/components/GameScreen";
import { StarrySky } from "@/components/scenes/StarrySky";

type Props = {
  overline: string;
  /** Headline before, inside and after the italic accent. */
  title: [string, string] | [string, string, string];
  sub?: string;
  /** Changes on every phase, so the headline fades in fresh. */
  phaseKey: string;
  rings?: "supernova" | "merger";
  /** Centre of the rings, in % of the screen. */
  ringsAt?: { x: number; y: number };
  glow?: "none" | "supernova";
  /** The players' stars (a <ul> of PlayerStar). */
  field: ReactNode;
  /** The action card for this phase. */
  children?: ReactNode;
};

/** The stargazing: the open sky, a centred headline, the players' stars and an action card. */
export function StargazingScreen({
  overline,
  title,
  sub,
  phaseKey,
  rings,
  ringsAt = { x: 50, y: 54 },
  glow,
  field,
  children,
}: Props) {
  const [before, accent, after] = title;
  return (
    <main className="sky-screen sky-wide:block sky-wide:h-dvh sky-wide:overflow-hidden relative flex min-h-dvh flex-col overflow-x-clip bg-sky-0 text-ink">
      <StarrySky glow={glow} />
      {rings && (
        <ShockRings key={`rings-${phaseKey}`} kind={rings} at={ringsAt} />
      )}

      <header
        key={`headline-${phaseKey}`}
        aria-live="polite"
        className="swap-in relative z-10 mx-auto flex w-190 max-w-[calc(100%-32px)] flex-col gap-1.5 pt-5 text-center md:pt-7"
      >
        <Overline>{overline}</Overline>
        <h1 className="display-md m-0">
          {before} <em className="text-accent">{accent}</em>
          {after ? ` ${after}` : ""}
        </h1>
        {sub && <p className="num-sm m-0 text-ink">{sub}</p>}
      </header>

      {field}
      {children}
    </main>
  );
}

function ShockRings({
  kind,
  at,
}: {
  kind: "supernova" | "merger";
  at: { x: number; y: number };
}) {
  const rings =
    kind === "supernova"
      ? [
          { d: 660, c: "scene-yellow", a: 35 },
          { d: 940, c: "accent", a: 25 },
        ]
      : [
          { d: 380, c: "scene-orange", a: 35 },
          { d: 560, c: "accent", a: 25 },
          { d: 780, c: "line", a: 40 },
        ];
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute size-0"
      style={{ left: `${at.x}%`, top: `${at.y}%` }}
    >
      {rings.map(({ d, c, a }, i) => (
        <span
          key={d}
          className="shock-ring absolute rounded-full border"
          style={{
            left: -d / 2,
            top: -d / 2,
            width: d,
            height: d,
            borderColor: `color-mix(in srgb, var(--${c}) ${a}%, transparent)`,
            animationDelay:
              kind === "merger" ? `${1400 + i * 80}ms` : `${i * 80}ms`,
          }}
        />
      ))}
    </div>
  );
}
