import { SceneCamera } from "./SceneCamera";
import { tk, useSvgId } from "./svg";

type Variant = "galaxy" | "deep";

const LABELS: Record<Variant, string> = {
  galaxy:
    "Inside the eyepiece: a spiral galaxy in orange, yellow and pink halftone, its rim printed slightly off-register in pink and blue.",
  deep: "Still inside the eyepiece, zoomed deeper: the last galaxy is a small orange smudge and faint red galaxies scatter across the dark.",
};

const RED_GALAXIES = [
  [820, 300, 14, 6],
  [960, 520, 10, 5],
  [560, 560, 12, 5],
  [720, 180, 8, 4],
  [1080, 260, 9, 4],
  [460, 420, 8, 3],
  [880, 640, 11, 5],
  [640, 360, 7, 3],
] as const;

/** Full-screen view through the eyepiece. "galaxy" after an answer, "deep" for the next target. */
export function LensView({ variant }: { variant: Variant }) {
  const id = useSvgId();
  const lens = `${id}-lens`;
  const dots = `${id}-dots`;
  const deep = variant === "deep";
  const [cx, cy, r] = deep ? [640, 430, 560] : [470, 420, 300];

  return (
    <SceneCamera
      anchor={{ x: cx, y: cy }}
      viewBox={[1280, 800]}
      alignY="mid"
      className="camera-arrive"
    >
      <svg
        role="img"
        aria-label={LABELS[variant]}
        viewBox="0 0 1280 800"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full"
      >
        <defs>
          <clipPath id={lens}>
            <circle cx={cx} cy={cy} r={r} />
          </clipPath>
          <pattern id={dots} width="8" height="8" patternUnits="userSpaceOnUse">
            <circle cx="4" cy="4" r="1.6" fill={tk("sky-000")} />
          </pattern>
          <Gradients id={id} />
        </defs>
        <rect width="1280" height="800" fill={tk("sky-000")} />

        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill={tk(deep ? "scene-lens-deep" : "scene-lens")}
        />

        <g clipPath={`url(#${lens})`}>
          {deep ? <DeepField id={id} /> : <Galaxy id={id} />}
          <rect
            width="1280"
            height="800"
            fill={`url(#${dots})`}
            opacity={deep ? 0.5 : 0.55}
          />
        </g>

        <circle
          cx={cx + 8}
          cy={cy - 6}
          r={r}
          fill="none"
          stroke={tk("scene-pink")}
          strokeWidth="10"
          opacity="0.85"
        />
        <circle
          cx={cx - 6}
          cy={cy + 6}
          r={r + 4}
          fill="none"
          stroke={tk("scene-blue")}
          strokeWidth="12"
        />
        {!deep && (
          <path
            d="M266 260 A260 260 0 0 1 400 176"
            fill="none"
            stroke={tk("ink")}
            strokeWidth="6"
            strokeLinecap="round"
            opacity="0.5"
          />
        )}
      </svg>
    </SceneCamera>
  );
}

function Gradients({ id }: { id: string }) {
  return (
    <>
      <radialGradient id={`${id}-halo`}>
        <stop offset="0" stopColor={tk("scene-orange")} stopOpacity="0.75" />
        <stop offset="0.6" stopColor={tk("scene-red")} stopOpacity="0.3" />
        <stop offset="1" stopColor={tk("scene-red")} stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`${id}-core`}>
        <stop offset="0" stopColor={tk("ink")} />
        <stop offset="0.35" stopColor={tk("scene-yellow")} />
        <stop offset="0.8" stopColor={tk("scene-orange")} stopOpacity="0.6" />
        <stop offset="1" stopColor={tk("scene-orange")} stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`${id}-red`}>
        <stop offset="0" stopColor={tk("scene-red-light")} />
        <stop offset="1" stopColor={tk("scene-crimson")} stopOpacity="0" />
      </radialGradient>
    </>
  );
}

function Galaxy({ id }: { id: string }) {
  return (
    <>
      <g fill={tk("ink")}>
        {[
          [300, 250],
          [610, 210],
          [660, 600],
          [250, 560],
          [400, 660],
          [700, 420],
          [230, 400],
        ].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="1.4" />
        ))}
      </g>
      <g transform="translate(470 410) rotate(-25)">
        <ellipse rx="230" ry="80" fill={`url(#${id}-halo)`} />
        <path
          d="M-190 14 C -110 74 40 60 100 -12"
          fill="none"
          stroke={tk("scene-pink")}
          strokeWidth="16"
          strokeLinecap="round"
          opacity="0.6"
        />
        <path
          d="M190 -14 C 110 -74 -40 -60 -100 12"
          fill="none"
          stroke={tk("scene-pink")}
          strokeWidth="16"
          strokeLinecap="round"
          opacity="0.6"
        />
        <ellipse rx="130" ry="46" fill={`url(#${id}-core)`} />
        <circle r="16" fill={tk("ink")} />
      </g>
    </>
  );
}

function DeepField({ id }: { id: string }) {
  return (
    <>
      <g transform="translate(330 250) rotate(-25)">
        <ellipse rx="46" ry="16" fill={tk("scene-orange")} opacity="0.7" />
        <ellipse rx="20" ry="7" fill={tk("scene-yellow")} />
      </g>
      <g fill={`url(#${id}-red)`}>
        {RED_GALAXIES.map(([x, y, rx, ry]) => (
          <ellipse key={`${x}-${y}`} cx={x} cy={y} rx={rx} ry={ry} />
        ))}
      </g>
      <g fill={tk("ink-faint")}>
        {[
          [200, 380],
          [760, 440],
          [1000, 400],
          [420, 620],
          [900, 140],
          [1120, 600],
        ].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="1.3" />
        ))}
      </g>
    </>
  );
}

/** Small final frame for the recap. */
export function FinalFrame({ label }: { label: string }) {
  const id = useSvgId();
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox="0 0 300 300"
      className="h-auto w-70 max-w-full"
    >
      <defs>
        <clipPath id={`${id}-lens`}>
          <circle cx="150" cy="150" r="130" />
        </clipPath>
        <pattern
          id={`${id}-dots`}
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="3" cy="3" r="1.1" fill={tk("sky-000")} />
        </pattern>
        <Gradients id={id} />
      </defs>
      <circle cx="150" cy="150" r="130" fill={tk("scene-lens")} />
      <g clipPath={`url(#${id}-lens)`}>
        <g fill={`url(#${id}-red)`}>
          {[
            [110, 110, 12, 5],
            [190, 160, 10, 4],
            [140, 210, 9, 4],
            [200, 90, 7, 3],
            [80, 180, 8, 3],
            [155, 140, 16, 6],
          ].map(([x, y, rx, ry]) => (
            <ellipse key={`${x}-${y}`} cx={x} cy={y} rx={rx} ry={ry} />
          ))}
        </g>
        <g fill={tk("ink-faint")}>
          <circle cx="60" cy="120" r="1.2" />
          <circle cx="230" cy="200" r="1.2" />
          <circle cx="170" cy="60" r="1.2" />
        </g>
        <rect
          width="300"
          height="300"
          fill={`url(#${id}-dots)`}
          opacity="0.5"
        />
      </g>
      <circle
        cx="154"
        cy="147"
        r="130"
        fill="none"
        stroke={tk("scene-pink")}
        strokeWidth="6"
        opacity="0.85"
      />
      <circle
        cx="146"
        cy="153"
        r="132"
        fill="none"
        stroke={tk("scene-blue")}
        strokeWidth="7"
      />
    </svg>
  );
}
