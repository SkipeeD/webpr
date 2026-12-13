"use client";

import { AnswerInput } from "@/components/AnswerInput";
import { DepthMeter } from "@/components/DepthMeter";
import { Overline } from "@/components/GameScreen";
import { PromptHeading } from "@/components/PromptHeading";
import { TargetProgress } from "@/components/TargetProgress";
import { TARGETS_PER_SURVEY } from "@/lib/format";
import type { Prompt } from "@/lib/survey";
import type { TierId } from "@/lib/tiers";

export type TargetProps = {
  /** The survey's number: "No. 141". */
  number: number;
  target: number;
  prompt: Prompt;
  done: (TierId | null)[];
  pointsSoFar: number;
  secondsLeft: number;
  initialValue: string;
  onAnswer: (text: string) => void;
  /** The last answer didn't land: why, and maybe one suggestion. */
  notice?: { text: string; suggestion?: string | null };
  /** An answer is on its way to the server. */
  sending?: boolean;
  /** Every change to the typed answer, so it can be sent when time runs out. */
  onType?: (text: string) => void;
};

/** The prompt, progress and answer card of an open target, over whichever scene is behind. */
export function TargetHud({
  number,
  target,
  prompt,
  done,
  pointsSoFar,
  secondsLeft,
  initialValue,
  onAnswer,
  notice,
  sending,
  onType,
}: TargetProps) {
  // Only the very first screen waits for its scene; between targets the timer is what matters.
  const wait = target === 1 ? "hud-first" : "";

  return (
    <>
      <div
        className={`hud hud-in z-1 ${wait} absolute top-8 right-4 left-4 flex flex-col gap-3.5 md:top-[clamp(16px,6vh,56px)] md:right-auto md:left-16 md:max-w-[min(640px,calc(100%-128px))]`}
      >
        <Overline>
          No. {number} — target {target} of {TARGETS_PER_SURVEY}
        </Overline>
        <PromptHeading prompt={prompt} />
        <TargetProgress current={target} done={done} />
      </div>

      <DepthMeter
        points={pointsSoFar}
        className={target === 1 ? "meter-first" : ""}
      />

      <div
        className={`hud hud-in z-1 ${wait} hud-in-late absolute inset-x-4 bottom-6 flex justify-end md:right-24 md:bottom-[clamp(16px,6vh,56px)] md:left-auto`}
      >
        <AnswerInput
          label={`Observation no. ${target}`}
          status={`so far · ${pointsSoFar} pts`}
          secondsLeft={secondsLeft}
          initialValue={initialValue}
          onSubmit={onAnswer}
          notice={notice}
          disabled={sending}
          onChange={onType}
        />
      </div>
    </>
  );
}
