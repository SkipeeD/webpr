import { Spark, tk, useSvgId } from "./svg";

const W = 1600;
const H = 1000;

/** Small deterministic PRNG so server and client draw the same sky. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

type Star = { x: number; y: number; r: number; o: number; c: string };

function makeStars(seed: number, count: number): Star[] {
  const rnd = rng(seed);
  const colours = [
    "ink",
    "ink",
    "ink",
    "ink-faint",
    "scene-blue-light",
    "star-blue-white",
  ];
  return Array.from({ length: count }, () => {
    const b = rnd();
    return {
      x: Math.round(rnd() * W),
      y: Math.round(rnd() * H),
      r: b > 0.94 ? 1.9 : b > 0.7 ? 1.3 : 0.8,
      o: 0.35 + rnd() * 0.65,
      c: colours[Math.floor(rnd() * colours.length)],
    };
  });
}

const STARS = makeStars(11, 190);
const SPARKS = [
  [140, 120, 0.7],
  [520, 70, 0.5],
  [880, 160, 0.6],
  [1260, 90, 0.8],
  [1480, 300, 0.5],
  [300, 420, 0.5],
  [1120, 470, 0.6],
  [700, 610, 0.4],
  [1400, 700, 0.5],
  [90, 760, 0.6],
] as const;
/** A few brighter sparks twinkle, out of step with each other. */
const TWINKLERS = [
  { x: 360, y: 210, s: 1.1, delay: "0s", fill: "ink" },
  { x: 1180, y: 250, s: 1.2, delay: "-1.1s", fill: "scene-yellow" },
  { x: 1500, y: 560, s: 0.9, delay: "-2.3s", fill: "ink" },
  { x: 180, y: 600, s: 1, delay: "-0.6s", fill: "star-blue-white" },
];

type Props = {
  /** "supernova" adds a warm flash glow at the centre of the field. */
  glow?: "none" | "supernova";
};

/**
 * The open night sky behind multiplayer: a deep gradient, a faint halftone Milky Way, a
 * horizon glow and a seeded star field. Static except for four twinkling sparks, which sit
 * in their own layer so they don't repaint the field.
 */
export function StarrySky({ glow = "none" }: Props) {
  const id = useSvgId();
  const u = (n: string) => `url(#${id}-${n})`;
  const d = (n: string) => `${id}-${n}`;

  return (
    <div className="absolute inset-0" aria-hidden="true">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full"
      >
        <defs>
          <linearGradient id={d("sky")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={tk("scene-lens")} />
            <stop offset="0.55" stopColor={tk("sky-000")} />
            <stop offset="1" stopColor={tk("scene-hill")} />
          </linearGradient>
          <radialGradient id={d("band")}>
            <stop offset="0" stopColor="white" stopOpacity="0.9" />
            <stop offset="1" stopColor="white" stopOpacity="0" />
          </radialGradient>
          <mask id={d("bandMask")}>
            <ellipse
              cx="800"
              cy="430"
              rx="900"
              ry="150"
              fill={u("band")}
              transform="rotate(-18 800 430)"
            />
          </mask>
          <pattern
            id={d("dots")}
            width="7"
            height="7"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="3.5" cy="3.5" r="1.3" fill={tk("scene-blue-light")} />
          </pattern>
          <radialGradient id={d("horizon")} cx="0.5" cy="1" r="0.7">
            <stop offset="0" stopColor={tk("scene-blue")} stopOpacity="0.45" />
            <stop offset="1" stopColor={tk("scene-blue")} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={d("flash")}>
            <stop
              offset="0"
              stopColor={tk("scene-yellow")}
              stopOpacity="0.28"
            />
            <stop offset="1" stopColor={tk("scene-yellow")} stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width={W} height={H} fill={u("sky")} />
        {/* Milky Way: printed halftone, strongest along the band. */}
        <rect
          width={W}
          height={H}
          fill={u("dots")}
          mask={u("bandMask")}
          opacity="0.35"
        />
        <rect width={W} height={H} fill={u("horizon")} />
        {glow === "supernova" && (
          <circle cx="800" cy="540" r="460" fill={u("flash")} />
        )}

        {STARS.map((s, i) => (
          <circle
            key={i}
            cx={s.x}
            cy={s.y}
            r={s.r}
            fill={tk(s.c)}
            opacity={s.o}
          />
        ))}
        <g fill={tk("ink")}>
          {SPARKS.map(([x, y, s]) => (
            <Spark key={`${x}-${y}`} x={x} y={y} s={s} />
          ))}
        </g>
      </svg>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full"
      >
        {TWINKLERS.map((t) => (
          <g
            key={`${t.x}-${t.y}`}
            className="twinkle"
            style={{
              transformOrigin: `${t.x}px ${t.y}px`,
              animationDelay: t.delay,
            }}
          >
            <Spark x={t.x} y={t.y} s={t.s} fill={tk(t.fill)} />
          </g>
        ))}
      </svg>
    </div>
  );
}
