"use client";

import { AnswerInput } from "@/components/AnswerInput";
import { DepthMeter } from "@/components/DepthMeter";
import { DiveStage, useDive } from "@/components/DiveStage";
import { GameScreen, Overline } from "@/components/GameScreen";
import { PromptHeading } from "@/components/PromptHeading";
import { LensView } from "@/components/scenes/LensView";
import { ObservatoryScene } from "@/components/scenes/ObservatoryScene";
import { TargetProgress } from "@/components/TargetProgress";
import { TARGETS_PER_SURVEY } from "@/lib/format";
import { PROMPTS, SURVEY } from "@/lib/sample";
import type { TierId } from "@/lib/tiers";

type Props = {
  target: number;
  done: (TierId | null)[];
  pointsSoFar: number;
  secondsLeft: number;
  initialValue: string;
  /** Called after the dive-in has played. */
  onAnswer: (text: string) => void;
};

/**
 * An open target. The first one is the astronomer at the telescope; every later one is already
 * inside the eyepiece, zoomed deeper.
 */
export function TargetView(props: Props) {
  const { target, done, pointsSoFar } = props;
  return (
    <GameScreen>
      <DiveStage>
        {target === 1 ? (
          <ObservatoryScene
            mode="observing"
            label="Seen from just behind: an astronomer in a yellow knitted hat and pink scarf leans to the eyepiece of a long blue telescope aimed at one circled star."
          />
        ) : (
          <LensView variant="deep" />
        )}

        <div className="hud hud-in absolute top-8 right-4 left-4 flex flex-col gap-3.5 md:top-14 md:right-auto md:left-16 md:max-w-[min(640px,calc(100%-128px))]">
          <Overline>
            No. {SURVEY.number} — target {target} of {TARGETS_PER_SURVEY}
          </Overline>
          <PromptHeading prompt={PROMPTS[target - 1]} />
          <TargetProgress current={target} done={done} />
        </div>

        <DepthMeter points={pointsSoFar} />

        <div className="hud hud-in hud-in-late absolute inset-x-4 bottom-6 flex justify-end md:right-24 md:bottom-14 md:left-auto">
          <Answer {...props} />
        </div>
      </DiveStage>
    </GameScreen>
  );
}

/** Inside DiveStage so submitting can play the dive before the next step. */
function Answer({
  target,
  pointsSoFar,
  secondsLeft,
  initialValue,
  onAnswer,
}: Props) {
  const dive = useDive();
  return (
    <AnswerInput
      label={`Observation no. ${target}`}
      status={`so far · ${pointsSoFar} pts`}
      secondsLeft={secondsLeft}
      initialValue={initialValue}
      onSubmit={(text) => dive(() => onAnswer(text))}
    />
  );
}
