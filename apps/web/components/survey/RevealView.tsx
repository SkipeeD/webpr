"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { Button } from "@/components/Button";
import { CountUp } from "@/components/CountUp";
import { DepthMeter } from "@/components/DepthMeter";
import { Overline } from "@/components/GameScreen";
import { LogbookCard } from "@/components/LogbookCard";
import { PromptHeading } from "@/components/PromptHeading";
import { SpectrumMeter } from "@/components/SpectrumMeter";
import { TierStamp } from "@/components/TierStamp";
import { formatLy, LY_PER_POINT, TARGETS_PER_SURVEY } from "@/lib/format";
import {
  isSkipKey,
  prefersReducedMotion,
  REVEAL as TIMING,
  REVEAL_MS,
} from "@/lib/motion";
import type { Prompt } from "@/lib/survey";
import { formatShare, type SurveyResult } from "@/lib/survey";
import { TIERS } from "@/lib/tiers";

type Props = {
  number: number;
  target: number;
  prompt: Prompt;
  result: SurveyResult;
  /** Survey points including this answer. */
  total: number;
  onNext: () => void;
  /** The first key skipped to the end of the reveal. */
  onSkip?: () => void;
};

const TIMING_VARS = {
  "--shift-delay": `${TIMING.shiftDelay}ms`,
  "--shift-ms": `${TIMING.shift}ms`,
  "--stamp-delay": `${TIMING.stampDelay}ms`,
  "--stamp-ms": `${TIMING.stamp}ms`,
  "--count-delay": `${TIMING.countDelay}ms`,
  "--count-ms": `${TIMING.count}ms`,
} as CSSProperties;

/**
 * Over the eyepiece sky: what the answer was worth and how much deeper it took the survey. The reveal
 * plays once; the first key skips to its end, the next one moves on.
 */
export function RevealView({
  number,
  target,
  prompt,
  result,
  total,
  onNext,
  onSkip,
}: Props) {
  const totalBn = ((total * LY_PER_POINT) / 1e9).toFixed(1);
  const last = target === TARGETS_PER_SURVEY;
  const tier = result.tier ? TIERS[result.tier] : null;
  // The rarer the answer, the harder its stamp hits and the wider the ring it throws.
  const impact = {
    "--slam": 1.4 + result.points / 100,
    "--burst": 1.2 + result.points / 250,
  } as CSSProperties;
  const [played, setPlayed] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setPlayed(true),
      prefersReducedMotion() ? 0 : REVEAL_MS,
    );
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isSkipKey(e)) return;
      e.preventDefault();
      if (played || prefersReducedMotion()) onNext();
      else {
        setPlayed(true);
        onSkip?.();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [played, onNext, onSkip]);

  return (
    <div className="reveal contents" data-played={played} style={TIMING_VARS}>
      <DepthMeter points={total} from={total - result.points} />

      <section
        aria-live="polite"
        className="panel-in z-1 absolute inset-x-4 top-8 flex flex-col gap-4 md:top-[clamp(16px,5vh,40px)] md:right-28 md:left-auto md:w-100"
      >
        <div>
          <Overline>
            No. {number} — target {target} of {TARGETS_PER_SURVEY}
          </Overline>
          <div className="mt-1.5">
            <PromptHeading prompt={prompt} as="p" size="title" />
          </div>
        </div>

        <SpectrumMeter tier={result.tier} />

        <LogbookCard className="flex flex-col gap-1.5 px-6 pt-6 pb-5 [--rule:28px]">
          <p className="label m-0 text-paper-label">Observation no. {target}</p>
          <p
            className={`hand-lg m-0 ${result.tier ? "" : "text-paper-ink-faint line-through"}`}
          >
            {result.answer}
          </p>
          <div className="flex justify-center py-2" style={impact}>
            <div className="relative">
              {tier && (
                <span
                  aria-hidden="true"
                  className={`score-burst pointer-events-none absolute inset-0 -rotate-6 border-[3px] ${tier.paper}`}
                />
              )}
              <div className="score-pop">
                <TierStamp
                  tier={result.tier}
                  points={<CountUp points={result.points} done={played} />}
                  size="lg"
                />
              </div>
            </div>
          </div>
          <div className="num-sm leading-7">
            {result.tier ? (
              <>
                <p className="m-0">
                  <strong className="font-medium text-paper-label">
                    +{formatLy(result.points)}
                  </strong>{" "}
                  deeper — now {totalBn} bn
                </p>
                {result.share != null && (
                  <p className="m-0">
                    only {formatShare(result.share)} of observers saw it
                  </p>
                )}
              </>
            ) : (
              <p className="m-0">
                No signal. &ldquo;{result.answer}&rdquo; isn&apos;t on our
                charts.
              </p>
            )}
            {result.mostCommon && result.mostCommon.length > 0 && (
              <p className="m-0">
                most wrote:{" "}
                {result.mostCommon
                  .map((c) => `${c.answer} ${formatShare(c.share)}`)
                  .join(" · ")}
              </p>
            )}
          </div>
        </LogbookCard>

        <div className="flex items-center gap-4 pt-2">
          <Button onClick={onNext}>
            {last ? "See tonight's log →" : "Next target →"}
          </Button>
          <span className="num-sm text-ink-faint">or any key</span>
        </div>
      </section>
    </div>
  );
}
