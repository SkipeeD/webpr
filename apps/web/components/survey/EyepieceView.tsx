"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { GameScreen } from "@/components/GameScreen";
import { DeepSky } from "@/components/scenes/DeepSky";
import { ObservatoryScene } from "@/components/scenes/ObservatoryScene";
import { useInBrowser } from "@/lib/browser";
import { DIVE, eyepieceRadius, GLIDE, LEAVE_MS } from "@/lib/motion";
import type { Prompt } from "@/lib/survey";
import type { SurveyResult } from "@/lib/survey";
import { RevealView } from "./RevealView";
import { TargetHud, type TargetProps } from "./TargetView";

type Props =
  | {
      kind: "target";
      target: TargetProps;
      /** The first answer is in: the camera is on its way into the eyepiece. */
      diving?: boolean;
      /** Tonight's survey is still loading: the scene plays, the card isn't shown yet. */
      waiting?: boolean;
    }
  | {
      kind: "reveal";
      number: number;
      target: number;
      prompt: Prompt;
      result: SurveyResult;
      total: number;
      onNext: () => void;
    };

const DIVE_VARS = {
  "--dive-ms": `${DIVE.ms}ms`,
  "--lens-delay": `${DIVE.lensDelay}ms`,
  "--lens-fade": `${DIVE.lensFade}ms`,
  "--hud-fade": `${DIVE.hudFade}ms`,
  "--eye-units": eyepieceRadius(DIVE.lensDelay, DIVE.ms).toFixed(1),
} as CSSProperties;

/**
 * The whole survey up to the recap. The first target is the astronomer at the telescope, with
 * the sky waiting unseen; answering it dives through the eyepiece, and from then on that one sky
 * stays on screen while the answer card and the reveal take turns over it. SurveyRun must keep
 * this mounted between those steps.
 */
export function EyepieceView(props: Props) {
  // The sky is computed from the camera, so it's drawn in the browser only.
  const inBrowser = useInBrowser();
  const [skipped, setSkipped] = useState<number | null>(null);
  const atTelescope = props.kind === "target" && props.target.target === 1;
  const diving = props.kind === "target" && Boolean(props.diving);
  const depth =
    props.kind === "reveal" ? props.total : props.target.pointsSoFar;
  // Where the sky starts: short of zero when it's going to be entered through the eyepiece.
  const [from] = useState(() => (atTelescope ? GLIDE.from : depth));

  // The sky starts moving as the lens begins to open.
  const [opening, setOpening] = useState(false);
  useEffect(() => {
    if (!diving) return;
    const timer = window.setTimeout(() => setOpening(true), GLIDE.delay);
    return () => window.clearTimeout(timer);
  }, [diving]);

  // On submit the question and card just answered stay for a moment and fade, as the camera
  // sets off. The first one has already faded during the dive.
  const [open, setOpen] = useState<TargetProps | null>(null);
  if (props.kind === "target" && open?.target !== props.target.target)
    setOpen(props.target);
  const leaving =
    props.kind === "reveal" && open?.target === props.target && open.target > 1
      ? open
      : null;
  const [gone, setGone] = useState<number | null>(null);
  const leavingTarget = leaving?.target;
  useEffect(() => {
    if (leavingTarget === undefined) return;
    const timer = window.setTimeout(() => setGone(leavingTarget), LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [leavingTarget]);

  const hud =
    props.kind === "target"
      ? props.waiting
        ? null
        : props.target
      : leaving && gone !== leaving.target
        ? leaving
        : null;

  return (
    <GameScreen>
      {atTelescope && (
        <div
          className={`absolute inset-0 ${diving ? "diving" : ""}`}
          style={DIVE_VARS}
        >
          <ObservatoryScene
            mode="observing"
            label="Seen from just behind: an astronomer in a yellow knitted hat and pink scarf leans to the eyepiece of a long blue telescope aimed at one circled star."
          />
        </div>
      )}
      {/* The sky, and during the dive the brass rim of the lens it's seen through. */}
      <div
        className={`@container-[size] pointer-events-none absolute inset-0 ${atTelescope && !diving ? "invisible" : ""} ${diving ? "lens-fade" : ""}`}
        style={DIVE_VARS}
      >
        {diving && (
          <div className="eyepiece lens-rim absolute inset-0 bg-(--scene-yellow)" />
        )}
        <div className={`absolute inset-0 ${diving ? "eyepiece lens" : ""}`}>
          {inBrowser && (
            <DeepSky
              depth={depth}
              from={from}
              hurry={props.kind === "reveal" && skipped === props.target}
              hold={atTelescope && !opening}
            />
          )}
        </div>
      </div>
      {/* Keyed by target, so the card keeps what was typed while it fades. */}
      {hud && (
        <div
          key={`target-${hud.target}`}
          className={`contents ${diving ? "diving-hud" : ""} ${props.kind === "reveal" ? "leaving-hud" : ""}`}
          style={
            { ...DIVE_VARS, "--leave-ms": `${LEAVE_MS}ms` } as CSSProperties
          }
          inert={props.kind === "reveal"}
        >
          <TargetHud {...hud} />
        </div>
      )}
      {props.kind === "reveal" && (
        <RevealView
          key={`reveal-${props.target}`}
          number={props.number}
          target={props.target}
          prompt={props.prompt}
          result={props.result}
          total={props.total}
          onNext={props.onNext}
          onSkip={() => setSkipped(props.target)}
        />
      )}
    </GameScreen>
  );
}
