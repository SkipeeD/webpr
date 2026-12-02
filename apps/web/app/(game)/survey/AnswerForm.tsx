"use client";

import { AnswerInput } from "@/components/AnswerInput";
import { useDive } from "@/components/DiveStage";

type Props = {
  target: number;
  secondsLeft: number;
  pointsSoFar: number;
  initialValue: string;
};

/** Preview wiring: submitting dives into the eyepiece, then shows "looking through". Replaced by the API mutation later. */
export function AnswerForm({ target, pointsSoFar, ...props }: Props) {
  const dive = useDive();
  return (
    <AnswerInput
      label={`Observation no. ${target}`}
      status={`so far · ${pointsSoFar} pts`}
      {...props}
      onSubmit={(text) =>
        dive(
          `/survey/looking?target=${target}&answer=${encodeURIComponent(text)}`,
        )
      }
    />
  );
}
