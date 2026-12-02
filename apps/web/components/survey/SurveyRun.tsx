"use client";

import { useEffect, useState } from "react";
import { TARGETS_PER_SURVEY } from "@/lib/format";
import { DIVE, isSkipKey, prefersReducedMotion } from "@/lib/motion";
import { RESULTS } from "@/lib/sample";
import { RecapView } from "./RecapView";
import { EyepieceView } from "./EyepieceView";

type Step =
  | { kind: "target"; target: number }
  | { kind: "diving" }
  | { kind: "reveal"; target: number }
  | { kind: "recap" };

// Preview data: what's already typed and the time left when a target opens.
const TYPED: Record<number, { value: string; secondsLeft: number }> = {
  1: { value: "Urugu", secondsLeft: 17 },
  5: { value: "Ouagadou", secondsLeft: 9 },
};

/**
 * Tonight's survey on one page, like the rest of the game: every step (target, diving in,
 * reveal, next target, recap) is a state change here, not a new URL. The sky stays
 * mounted from start to recap (see EyepieceView), so the dive carries on from one target to the
 * next.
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

  // The dive into the eyepiece, then the first reveal. Any key skips it. Under reduced motion
  // it goes straight on.
  useEffect(() => {
    if (step.kind !== "diving") return;
    const reveal = () => setStep({ kind: "reveal", target: 1 });
    const timer = window.setTimeout(
      reveal,
      prefersReducedMotion() ? 0 : DIVE.ms,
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

  if (step.kind === "recap") return <RecapView />;

  // Every other step is the same element in the same place, so the sky stays mounted.
  if (step.kind === "reveal")
    return (
      <EyepieceView
        kind="reveal"
        target={step.target}
        result={RESULTS[step.target - 1]}
        total={pointsThrough(step.target)}
        onNext={next}
      />
    );

  const target = step.kind === "diving" ? 1 : step.target;
  const typed = TYPED[target] ?? { value: "", secondsLeft: 25 };
  return (
    <EyepieceView
      kind="target"
      diving={step.kind === "diving"}
      target={{
        target,
        done: RESULTS.slice(0, target - 1).map((r) => r.tier),
        pointsSoFar: pointsThrough(target - 1),
        secondsLeft: typed.secondsLeft,
        initialValue: typed.value,
        // Only the first answer dives in from the telescope. After that we're already inside
        // the eyepiece, so the camera just keeps going.
        onAnswer: () =>
          setStep(
            target === 1 ? { kind: "diving" } : { kind: "reveal", target },
          ),
      }}
    />
  );
}
