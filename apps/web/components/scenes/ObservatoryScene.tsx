import type { ReactNode } from "react";
import { SceneCamera } from "./SceneCamera";
import { Spark, tk, useSvgId } from "./svg";

type Props = {
  /**
   * "idle" (home): telescope resting low, astronomer upright.
   * "observing" (first target): the telescope swings up to the star and the astronomer leans
   * into the eyepiece, then the sight line appears.
   */
  mode?: "idle" | "observing";
  label: string;
};

/**
 * The drawing lives in a 1280×800 space. The viewBox adds 160 units of land on each side and
 * 200 units of sky above, so the scene "zooms out" and the target star survives the crop on
 * wide screens. Content coordinates stay 0–1280 × 0–800 thanks to the translate below.
 */
const PAD_X = 160;
const PAD_Y = 200;
const VB_W = 1280 + PAD_X * 2;
const VB_H = 800 + PAD_Y;

/** Where the target star sits: on the line of the telescope barrel, just past its tip. */
const STAR = { x: 1071, y: 207 };
/** The yellow eyepiece lens: the camera dives at it and the sky opens out of it. */
const EYEPIECE = { x: 517, y: 546 };

/** Shifts drawing coordinates into the padded viewBox. */
const SHIFT = `translate(${PAD_X} ${PAD_Y})`;

/**
 * One stacked SVG. All layers share the viewBox so they line up exactly.
 * Animated groups sit at the top level (shift={false}) so their CSS transform-origin is in
 * plain viewBox units; they apply SHIFT inside themselves.
 */
function Layer({
  children,
  label,
  shift = true,
}: {
  children: ReactNode;
  label?: string;
  shift?: boolean;
}) {
  return (
    <svg
      {...(label
        ? { role: "img", "aria-label": label }
        : { "aria-hidden": true })}
      viewBox={`0 0 ${VB_W} ${VB_H}`}
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-0 size-full"
    >
      {shift ? <g transform={SHIFT}>{children}</g> : children}
    </svg>
  );
}

/**
 * The astronomer at the telescope, seen from behind. Home and first target.
 * Three layers so the moving parts only repaint their own layer: the static sky, the
 * twinkling target, and the figure (telescope + astronomer).
 */
export function ObservatoryScene({ mode = "idle", label }: Props) {
  const id = useSvgId();
  const sky = `${id}-sky`;
  const dots = `${id}-dots`;
  const fade = `${id}-fade`;
  const mask = `${id}-mask`;
  const observing = mode === "observing";

  return (
    <SceneCamera
      anchor={{ x: EYEPIECE.x + PAD_X, y: EYEPIECE.y + PAD_Y }}
      viewBox={[VB_W, VB_H]}
      alignY="max"
      className={observing ? "scene-intro" : "scene-rest"}
    >
      {/* Sky, landscape and observatory: never animates. */}
      <Layer label={label}>
        <defs>
          <linearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={tk("sky-000")} />
            <stop offset="1" stopColor={tk("sky-200")} />
          </linearGradient>
          <pattern id={dots} width="9" height="9" patternUnits="userSpaceOnUse">
            <circle cx="4.5" cy="4.5" r="1.7" fill={tk("scene-blue-light")} />
          </pattern>
          <linearGradient id={fade} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0.48" stopColor="white" stopOpacity="0" />
            <stop offset="0.88" stopColor="white" stopOpacity="0.7" />
          </linearGradient>
          <mask id={mask}>
            <rect
              x={-PAD_X}
              y={-PAD_Y}
              width={VB_W}
              height={VB_H}
              fill={`url(#${fade})`}
            />
          </mask>
        </defs>

        <rect
          x={-PAD_X}
          y={-PAD_Y}
          width={VB_W}
          height={VB_H}
          fill={`url(#${sky})`}
        />
        <rect
          x={-PAD_X}
          y={-PAD_Y}
          width={VB_W}
          height={VB_H}
          fill={`url(#${dots})`}
          mask={`url(#${mask})`}
        />

        <g fill={tk("ink")}>
          <Spark x={760} y={90} s={0.5} />
          <Spark x={880} y={300} s={0.6} />
          <Spark x={1200} y={380} s={0.5} />
          <Spark x={640} y={260} s={0.4} />
          <Spark x={300} y={-80} s={0.5} />
          <Spark x={1340} y={40} s={0.6} />
          <circle cx="980" cy="60" r="1.6" />
          <circle cx="1160" cy="200" r="1.4" />
          <circle cx="720" cy="380" r="1.2" />
          <circle cx="1240" cy="90" r="1.2" />
          <circle cx="860" cy="170" r="1.2" />
          <circle cx="560" cy="-120" r="1.4" />
          <circle cx="1020" cy="-60" r="1.2" />
          <circle cx="-60" cy="240" r="1.2" />
          {observing && (
            <>
              <Spark x={180} y={120} s={0.7} />
              <Spark x={90} y={420} s={0.5} />
              <circle cx="320" cy="60" r="1.6" />
              <circle cx="520" cy="180" r="1.4" />
              <circle cx="420" cy="330" r="1.2" />
            </>
          )}
        </g>

        {/* Far hill and observatory dome. */}
        <path
          d="M-160 650 L0 640 C 300 590 600 620 900 600 S 1180 590 1280 610 L1440 620 V800 H-160 Z"
          fill={tk("scene-hill")}
        />
        <rect x="1040" y="560" width="84" height="46" fill={tk("sky-100")} />
        <path d="M1040 562 A42 42 0 0 1 1124 562 Z" fill={tk("sky-100")} />
        <rect
          x="1076"
          y="524"
          width="12"
          height="38"
          fill={tk("scene-yellow")}
        />
        <path
          d="M-160 720 L0 712 C 300 668 720 698 1280 684 L1440 690 V800 H-160 Z"
          fill={tk("scene-ground")}
        />
      </Layer>

      {/* The target: circled star that twinkles, and the sight line once aimed. */}
      <Layer shift={false}>
        <g transform={SHIFT}>
          <circle
            cx={STAR.x}
            cy={STAR.y}
            r="30"
            fill="none"
            stroke={tk("scene-pink")}
            strokeWidth="2"
            strokeDasharray="5 6"
          />
        </g>
        <g
          className="twinkle"
          style={{ transformOrigin: `${STAR.x + PAD_X}px ${STAR.y + PAD_Y}px` }}
        >
          <g transform={SHIFT}>
            <Spark x={STAR.x} y={STAR.y} s={1.4} fill={tk("scene-yellow")} />
          </g>
        </g>
        {observing && (
          <line
            transform={SHIFT}
            className="sight-line"
            x1="1012"
            y1="243"
            x2="1046"
            y2="222"
            stroke={tk("scene-pink")}
            strokeWidth="2"
            strokeDasharray="2 8"
            strokeLinecap="round"
          />
        )}
      </Layer>

      {/* Tripod, telescope and astronomer. */}
      <Layer shift={false}>
        <g
          transform={SHIFT}
          stroke={tk("sky-100")}
          strokeWidth="12"
          strokeLinecap="round"
        >
          <line x1="696" y1="450" x2="626" y2="740" />
          <line x1="696" y1="450" x2="776" y2="740" />
          <line x1="696" y1="450" x2="704" y2="760" />
        </g>

        {/* Rotates around the mount: low at rest, aimed at the star when observing. */}
        <g
          className="scene-aim"
          style={{ transformOrigin: `${696 + PAD_X}px ${436 + PAD_Y}px` }}
        >
          <g transform={`${SHIFT} translate(560 520) rotate(-31.5)`}>
            <rect
              x="-50"
              y="-10"
              width="56"
              height="20"
              rx="3"
              fill={tk("sky-100")}
            />
            <ellipse cx="-50" cy="0" rx="4" ry="9" fill={tk("scene-yellow")} />
            <rect
              x="0"
              y="-24"
              width="470"
              height="48"
              rx="8"
              fill={tk("scene-blue")}
            />
            <rect
              x="0"
              y="-24"
              width="470"
              height="9"
              rx="4"
              fill={tk("scene-blue-light")}
            />
            <rect
              x="420"
              y="-32"
              width="100"
              height="64"
              rx="6"
              fill={tk("scene-blue")}
            />
            <rect
              x="420"
              y="-32"
              width="100"
              height="10"
              rx="5"
              fill={tk("scene-blue-light")}
            />
            <rect
              x="120"
              y="-24"
              width="14"
              height="48"
              fill={tk("scene-yellow")}
            />
            <rect
              x="300"
              y="-24"
              width="14"
              height="48"
              fill={tk("scene-yellow")}
            />
          </g>
        </g>
        <circle
          transform={SHIFT}
          cx="696"
          cy="440"
          r="14"
          fill={tk("sky-100")}
        />

        {/* The astronomer: upright at rest, leaning into the eyepiece when observing. */}
        <g className="scene-lean">
          <g transform={SHIFT}>
            <path
              d="M300 800 C 300 650 370 588 470 582 C 570 588 630 650 640 800 Z"
              fill={tk("scene-coat")}
            />
            <path
              d="M300 800 C 300 650 370 588 470 582"
              fill="none"
              stroke={tk("scene-blue")}
              strokeWidth="4"
            />
            <line
              x1="590"
              y1="660"
              x2="612"
              y2="548"
              stroke={tk("scene-coat")}
              strokeWidth="44"
              strokeLinecap="round"
            />
            <rect
              x="440"
              y="596"
              width="30"
              height="150"
              rx="8"
              fill={tk("scene-pink")}
            />
            {observing && (
              <g fill={tk("scene-pink")}>
                <rect x="442" y="744" width="5" height="16" />
                <rect x="451" y="744" width="5" height="16" />
                <rect x="460" y="744" width="5" height="16" />
              </g>
            )}
            <path
              d="M418 566 Q470 594 522 566 L528 592 Q470 622 412 592 Z"
              fill={tk("scene-pink")}
            />
            <circle cx="470" cy="530" r="50" fill={tk("scene-lens")} />
            <path
              d="M420 528 A50 50 0 0 1 520 528 Z"
              fill={tk("scene-yellow")}
            />
            <g stroke={tk("scene-yellow-dark")} strokeWidth="3">
              <line x1="440" y1="496" x2="440" y2="528" />
              <line x1="455" y1="484" x2="455" y2="528" />
              <line x1="470" y1="480" x2="470" y2="528" />
              <line x1="485" y1="484" x2="485" y2="528" />
              <line x1="500" y1="496" x2="500" y2="528" />
            </g>
            <rect
              x="416"
              y="518"
              width="108"
              height="18"
              rx="9"
              fill={tk("scene-pink")}
            />
            <circle cx="470" cy="470" r="18" fill={tk("scene-pink")} />
          </g>
        </g>
      </Layer>
    </SceneCamera>
  );
}
