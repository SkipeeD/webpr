import type { CSSProperties } from "react";
import { GameScreen, Overline } from "@/components/GameScreen";
import { LogbookCard } from "@/components/LogbookCard";
import { EyepieceDive } from "@/components/scenes/EyepieceDive";
import { TARGETS_PER_SURVEY } from "@/lib/format";
import { THROUGH_DELAY_MS, THROUGH_MS } from "@/lib/motion";
import { SURVEY } from "@/lib/sample";

/** Over the shoulder into the eyepiece. Shown once, after the first answer, while it's checked. */
export function LookingView({
  target,
  answer,
}: {
  target: number;
  answer: string;
}) {
  return (
    <GameScreen>
      <div
        className="contents"
        style={
          {
            "--through-delay": `${THROUGH_DELAY_MS}ms`,
            "--through-ms": `${THROUGH_MS}ms`,
          } as CSSProperties
        }
      >
        <EyepieceDive />
      </div>

      <div className="absolute top-8 left-4 flex flex-col gap-2.5 md:top-14 md:left-16">
        <Overline>
          No. {SURVEY.number} — target {target} of {TARGETS_PER_SURVEY}
        </Overline>
        <p className="display-md m-0 italic" aria-live="polite">
          looking through…
        </p>
      </div>

      <div className="absolute inset-x-4 bottom-6 flex justify-end md:right-24 md:bottom-14 md:left-auto">
        <LogbookCard className="flex w-95 max-w-full flex-col gap-1 px-6 py-6">
          <p className="label m-0 text-paper-label">Observation no. {target}</p>
          <p className="hand-lg m-0">{answer}</p>
          <span className="label -rotate-6 self-end border-2 border-paper-label px-3 py-1 tracking-[0.12em] text-paper-label">
            Logged · searching
          </span>
        </LogbookCard>
      </div>
    </GameScreen>
  );
}
