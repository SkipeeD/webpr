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
  glow,
  field,
  children,
}: Props) {
  const [before, accent, after] = title;
  return (
    <main className="sky-screen sky-wide:block sky-wide:h-dvh sky-wide:overflow-hidden relative flex min-h-dvh flex-col overflow-clip bg-sky-0 text-ink">
      <StarrySky glow={glow} />

      <header
        key={`headline-${phaseKey}`}
        aria-live="polite"
        className="head-in relative z-10 mx-auto flex w-190 max-w-[calc(100%-32px)] flex-col gap-1.5 pt-5 text-center md:pt-7"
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
