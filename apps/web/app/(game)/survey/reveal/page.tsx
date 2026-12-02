import { AutoAdvance } from "@/components/AutoAdvance";
import { ButtonLink } from "@/components/Button";
import { DepthMeter } from "@/components/DepthMeter";
import { GameScreen, Overline } from "@/components/GameScreen";
import { LogbookCard } from "@/components/LogbookCard";
import { PromptHeading } from "@/components/PromptHeading";
import { LensView } from "@/components/scenes/LensView";
import { TierStamp } from "@/components/TierStamp";
import { formatLy, LY_PER_POINT, TARGETS_PER_SURVEY } from "@/lib/format";
import { PROMPTS, RESULTS, REVEAL, SURVEY } from "@/lib/sample";

export default async function RevealPage({
  searchParams,
}: {
  searchParams: Promise<{ target?: string }>;
}) {
  const { target: raw } = await searchParams;
  const target = Math.min(
    TARGETS_PER_SURVEY,
    Math.max(1, Number(raw) || REVEAL.target),
  );
  const result = RESULTS[target - 1];
  const total = RESULTS.slice(0, target).reduce((sum, r) => sum + r.points, 0);
  const totalBn = ((total * LY_PER_POINT) / 1e9).toFixed(1);
  const last = target === TARGETS_PER_SURVEY;
  const next = last ? "/recap" : `/survey?target=${target + 1}`;

  return (
    <GameScreen>
      <LensView variant="galaxy" />
      <DepthMeter points={total} />
      <AutoAdvance href={next} anyKey />

      <section
        aria-live="polite"
        className="absolute inset-x-4 top-8 flex flex-col gap-5 md:top-18 md:right-28 md:left-auto md:w-100"
      >
        <div>
          <Overline>
            No. {SURVEY.number} — target {target} of {TARGETS_PER_SURVEY}
          </Overline>
          <div className="mt-1.5">
            <PromptHeading prompt={PROMPTS[target - 1]} as="p" size="title" />
          </div>
        </div>

        <LogbookCard className="relative flex flex-col gap-1.5 px-6 pt-6 pb-6 [--rule:40px]">
          <p className="label m-0 text-paper-label">Observation no. {target}</p>
          <p
            className={`hand-lg m-0 ${result.tier ? "" : "text-paper-ink-faint line-through"}`}
          >
            {result.answer}
          </p>
          <div className="absolute top-6 right-4">
            <TierStamp tier={result.tier} points={result.points} size="lg" />
          </div>
          <div className="num-sm leading-10">
            {result.tier ? (
              <>
                <p className="m-0">
                  <strong className="font-medium text-paper-label">
                    +{formatLy(result.points)}
                  </strong>{" "}
                  deeper — now {totalBn} bn
                </p>
                <p className="m-0">only {REVEAL.share} of observers saw it</p>
              </>
            ) : (
              <p className="m-0">
                No signal. &ldquo;{result.answer}&rdquo; isn&apos;t on our
                charts.
              </p>
            )}
            <p className="m-0">most wrote: {REVEAL.mostCommon}</p>
          </div>
        </LogbookCard>

        <div className="flex items-center gap-4 pt-2">
          <ButtonLink href={next}>
            {last ? "See tonight's log →" : "Next target →"}
          </ButtonLink>
          <span className="num-sm text-ink-faint">or any key</span>
        </div>
      </section>
    </GameScreen>
  );
}
