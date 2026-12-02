import type { ReactNode } from "react";
import { Overline } from "@/components/GameScreen";
import { StarrySky } from "@/components/scenes/StarrySky";
import { PlayerStar, type Player } from "./PlayerStar";

type Props = {
  overline: string;
  /** Headline before and inside the italic accent: ["Name a bone in the", "human body"]. */
  title: [string, string] | [string, string, string];
  sub?: string;
  players: Player[];
  /** Shock rings centred on the field. */
  rings?: "supernova" | "duel";
  glow?: "none" | "supernova";
  children?: ReactNode;
};

/** A multiplayer screen: the open sky, a centred headline, the players' stars and an action card. */
export function ObservatoryScreen({
  overline,
  title,
  sub,
  players,
  rings,
  glow,
  children,
}: Props) {
  const [before, accent, after] = title;
  return (
    <main className="relative min-h-dvh overflow-hidden bg-sky-0 text-ink md:h-dvh md:min-h-[760px]">
      <StarrySky glow={glow} />
      {rings && <ShockRings kind={rings} />}

      <header className="relative z-10 mx-auto flex w-190 max-w-[calc(100%-32px)] flex-col gap-1.5 pt-7 text-center">
        <Overline>{overline}</Overline>
        <h1 className="display-md m-0">
          {before} <em className="text-accent">{accent}</em>
          {after ? ` ${after}` : ""}
        </h1>
        {sub && <p className="num-sm m-0 text-ink">{sub}</p>}
      </header>

      <ul className="player-field relative z-10 m-0 list-none p-0">
        {players.map((p) => (
          <PlayerStar key={p.name} p={p} />
        ))}
      </ul>

      {children}
      <div className="grain" aria-hidden="true" />
    </main>
  );
}

function ShockRings({ kind }: { kind: "supernova" | "duel" }) {
  const rings =
    kind === "supernova"
      ? [
          { d: 660, c: "scene-yellow", a: 35 },
          { d: 940, c: "accent", a: 25 },
        ]
      : [
          { d: 520, c: "accent", a: 30 },
          { d: 760, c: "line", a: 45 },
          { d: 1040, c: "accent", a: 15 },
        ];
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute top-[54%] left-1/2 size-0"
    >
      {rings.map(({ d, c, a }) => (
        <span
          key={d}
          className="shock-ring absolute rounded-full border"
          style={{
            left: -d / 2,
            top: -d / 2,
            width: d,
            height: d,
            borderColor: `color-mix(in srgb, var(--${c}) ${a}%, transparent)`,
          }}
        />
      ))}
    </div>
  );
}
