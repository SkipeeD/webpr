"use client";

import { useEffect, useState } from "react";
import { TARGETS_PER_SURVEY } from "@/lib/format";
import { isSkipKey, LOOKING_MS, prefersReducedMotion } from "@/lib/motion";
import { RESULTS } from "@/lib/sample";
import { LookingView } from "./LookingView";
import { RecapView } from "./RecapView";
import { RevealView } from "./RevealView";
import { TargetView } from "./TargetView";

type Step =
  | { kind: "target"; target: number }
  | { kind: "looking"; target: number; answer: string }
  | { kind: "reveal"; target: number }
  | { kind: "recap" };

// Preview data: what's already typed and the time left when a target opens.
const TYPED: Record<number, { value: string; secondsLeft: number }> = {
  1: { value: "Urugu", secondsLeft: 17 },
  5: { value: "Ouagadou", secondsLeft: 9 },
};

/**
 * Tonight's survey on one page, like the rest of the game: every step (target, looking through,
 * reveal, next target, recap) is a state change here, not a new URL. Each step remounts its view
 * (keyed below), so its entrance animations play as if it were a new screen.
 *
 * Preview wiring: results come from sample data. Live play replaces it with the run API
 * (next target, submit answer) and the server's timer.
 */
export function SurveyRun() {
  const [step, setStep] = useState<Step>({ kind: "target", target: 1 });

  const pointsThrough = (n: number) =>
    RESULTS.slice(0, n).reduce((sum, r) => sum + r.points, 0);

  function next() {
    setStep((s) => {
      if (s.kind !== "reveal") return s;
      return s.target === TARGETS_PER_SURVEY
        ? { kind: "recap" }
        : { kind: "target", target: s.target + 1 };
    });
  }

  // "Looking through" plays its dive, then the reveal. Any key skips it. Under reduced motion
  // it goes straight on.
  useEffect(() => {
    if (step.kind !== "looking") return;
    const reveal = () => setStep({ kind: "reveal", target: step.target });
    const timer = window.setTimeout(
      reveal,
      prefersReducedMotion() ? 0 : LOOKING_MS,
    );
    const onKey = (e: KeyboardEvent) => {
      if (!isSkipKey(e)) return;
      e.preventDefault();
      reveal();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [step]);

  // New step, new view: move the page back to the top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  switch (step.kind) {
    case "target": {
      const typed = TYPED[step.target] ?? { value: "", secondsLeft: 25 };
      return (
        <TargetView
          key={`target-${step.target}`}
          target={step.target}
          done={RESULTS.slice(0, step.target - 1).map((r) => r.tier)}
          pointsSoFar={pointsThrough(step.target - 1)}
          secondsLeft={typed.secondsLeft}
          initialValue={typed.value}
          // Only the first answer looks over the astronomer's shoulder. After that we're already
          // inside the eyepiece, so the camera keeps diving deeper, straight to the reveal.
          onAnswer={(answer) =>
            setStep(
              step.target === 1
                ? { kind: "looking", target: 1, answer }
                : { kind: "reveal", target: step.target },
            )
          }
        />
      );
    }
    case "looking":
      return (
        <LookingView key="looking" target={step.target} answer={step.answer} />
      );
    case "reveal":
      return (
        <RevealView
          key={`reveal-${step.target}`}
          target={step.target}
          result={RESULTS[step.target - 1]}
          total={pointsThrough(step.target)}
          onNext={next}
        />
      );
    case "recap":
      return <RecapView key="recap" />;
  }
}
