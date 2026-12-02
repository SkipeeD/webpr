"use client";

import {
  useEffect,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { GameScreen } from "@/components/GameScreen";
import { DeepSky } from "@/components/scenes/DeepSky";
import { ObservatoryScene } from "@/components/scenes/ObservatoryScene";
import { DIVE, GLIDE } from "@/lib/motion";
import type { SampleResult } from "@/lib/sample";
import { RevealView } from "./RevealView";
import { TargetHud, type TargetProps } from "./TargetView";

type Props =
  | {
      kind: "target";
      target: TargetProps;
      /** The first answer is in: the camera is on its way into the eyepiece. */
      diving?: boolean;
    }
  | {
      kind: "reveal";
      target: number;
      result: SampleResult;
      total: number;
      onNext: () => void;
    };

const DIVE_VARS = {
  "--dive-ms": `${DIVE.ms}ms`,
  "--lens-delay": `${DIVE.lensDelay}ms`,
} as CSSProperties;

const never = () => () => {};
/** False while server rendering and hydrating, true from then on. */
const useInBrowser = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );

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
              instant={props.kind === "reveal" && skipped === props.target}
              hold={atTelescope && !opening}
            />
          )}
        </div>
      </div>
      {props.kind === "reveal" ? (
        <RevealView
          key={`reveal-${props.target}`}
          target={props.target}
          result={props.result}
          total={props.total}
          onNext={props.onNext}
          onSkip={() => setSkipped(props.target)}
        />
      ) : (
        <div
          key={`target-${props.target.target}`}
          className={`contents ${diving ? "diving-hud" : ""}`}
        >
          <TargetHud {...props.target} />
        </div>
      )}
    </GameScreen>
  );
}
