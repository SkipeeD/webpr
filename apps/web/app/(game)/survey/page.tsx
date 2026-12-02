import { DepthMeter } from "@/components/DepthMeter";
import { DiveStage } from "@/components/DiveStage";
import { GameScreen, Overline } from "@/components/GameScreen";
import { PromptHeading } from "@/components/PromptHeading";
import { LensView } from "@/components/scenes/LensView";
import { ObservatoryScene } from "@/components/scenes/ObservatoryScene";
import { TargetProgress } from "@/components/TargetProgress";
import { TARGETS_PER_SURVEY } from "@/lib/format";
import { PROMPTS, RESULTS, SURVEY } from "@/lib/sample";
import { AnswerForm } from "./AnswerForm";

// Static preview data: ?target=1..7 picks the open target.
const TYPED: Record<number, { value: string; secondsLeft: number }> = {
  1: { value: "Urugu", secondsLeft: 17 },
  5: { value: "Ouagadou", secondsLeft: 9 },
};

export default async function TargetPage({
  searchParams,
}: {
  searchParams: Promise<{ target?: string }>;
}) {
  const { target: raw } = await searchParams;
  const target = Math.min(TARGETS_PER_SURVEY, Math.max(1, Number(raw) || 1));
  const done = RESULTS.slice(0, target - 1);
  const pointsSoFar = done.reduce((sum, r) => sum + r.points, 0);
  const typed = TYPED[target] ?? { value: "", secondsLeft: 25 };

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
          <TargetProgress current={target} done={done.map((r) => r.tier)} />
        </div>

        <DepthMeter points={pointsSoFar} />

        <div className="hud hud-in hud-in-late absolute inset-x-4 bottom-6 flex justify-end md:right-24 md:bottom-14 md:left-auto">
          <AnswerForm
            key={target}
            target={target}
            secondsLeft={typed.secondsLeft}
            pointsSoFar={pointsSoFar}
            initialValue={typed.value}
          />
        </div>
      </DiveStage>
    </GameScreen>
  );
}
