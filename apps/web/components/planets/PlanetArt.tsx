import type { ReactNode } from "react";
import { tk, useSvgId } from "@/components/scenes/svg";
import type { PlanetKind } from "@/lib/planets";

// The planets are drawn on a 200 × 200 field. Their surfaces are 1000 wide: two identical 500
// halves, so sliding one half along loops without a seam.
const HALF = 500;

type Noise = {
  tone: string;
  frequency: string;
  octaves: number;
  seed: number;
  /** Alpha = gain × noise + offset: higher gain makes harder-edged patches. */
  gain: number;
  offset: number;
  opacity?: number;
};

type Layer = {
  /** Seconds for one turn of the surface. */
  turn: number;
  noise: Noise[];
  spots?: {
    cx: number;
    cy: number;
    rx: number;
    ry: number;
    tone: string;
    opacity?: number;
  }[];
};

type Art = {
  r: number;
  /** Strength of the highlight. */
  shine: number;
  /** A thin glow of atmosphere on the lit limb. */
  rim?: { tone: string; opacity: number };
  layers: Layer[];
};

const noise = (
  tone: string,
  frequency: string,
  octaves: number,
  seed: number,
  gain: number,
  offset: number,
  opacity = 1,
): Noise => ({ tone, frequency, octaves, seed, gain, offset, opacity });

const ART: Record<PlanetKind, Art> = {
  mercury: {
    r: 80,
    shine: 0.22,
    layers: [
      {
        turn: 600,
        noise: [
          noise("planet-mercury-pit", "0.08", 3, 3, 5, -2.6, 0.55),
          noise("planet-mercury-ray", "0.11", 2, 8, 5, -3.2, 0.25),
        ],
      },
    ],
  },
  venus: {
    r: 80,
    shine: 0.3,
    rim: { tone: "planet-venus-rim", opacity: 0.4 },
    layers: [
      {
        turn: 400,
        noise: [
          noise("planet-venus-cloud", "0.012 0.03", 4, 5, 2.2, -0.9, 0.7),
        ],
      },
    ],
  },
  earth: {
    r: 80,
    shine: 0.22,
    rim: { tone: "planet-earth-rim", opacity: 0.55 },
    layers: [
      {
        turn: 260,
        noise: [
          noise("planet-earth-land", "0.02", 5, 11, 6, -3.1),
          noise("planet-earth-desert", "0.02", 5, 11, 6, -3.5, 0.7),
        ],
      },
      {
        turn: 170,
        noise: [noise("star-white", "0.03", 4, 21, 3.2, -1.6, 0.8)],
      },
    ],
  },
  mars: {
    r: 80,
    shine: 0.2,
    layers: [
      {
        turn: 280,
        noise: [noise("planet-mars-plain", "0.018", 5, 9, 4, -2, 0.5)],
      },
    ],
  },
  jupiter: {
    r: 80,
    shine: 0.22,
    layers: [
      {
        turn: 150,
        noise: [
          noise("planet-jupiter-belt", "0.004 0.07", 3, 4, 3, -1.2, 0.75),
          noise("planet-jupiter-zone", "0.004 0.06", 3, 7, 3, -1.3, 0.6),
        ],
        spots: [
          { cx: 106, cy: 122, rx: 16, ry: 9, tone: "planet-jupiter-spot-halo" },
          { cx: 106, cy: 122, rx: 12, ry: 6.5, tone: "planet-jupiter-spot" },
        ],
      },
    ],
  },
  saturn: {
    r: 54,
    shine: 0.24,
    layers: [
      {
        turn: 170,
        noise: [noise("planet-saturn-band", "0.004 0.05", 3, 12, 2, -0.8, 0.5)],
      },
    ],
  },
  uranus: {
    r: 68,
    shine: 0.3,
    rim: { tone: "planet-uranus-rim", opacity: 0.4 },
    layers: [],
  },
  neptune: {
    r: 80,
    shine: 0.22,
    rim: { tone: "star-blue-glow", opacity: 0.5 },
    layers: [
      {
        turn: 190,
        noise: [
          noise("planet-neptune-band", "0.004 0.05", 3, 15, 2.4, -1, 0.45),
        ],
        spots: [
          { cx: 64, cy: 114, rx: 13, ry: 7, tone: "planet-neptune-storm" },
          {
            cx: 92,
            cy: 96,
            rx: 14,
            ry: 2.5,
            tone: "star-white",
            opacity: 0.85,
          },
          { cx: 56, cy: 128, rx: 9, ry: 2, tone: "star-white", opacity: 0.7 },
        ],
      },
    ],
  },
};

// Saturn's rings: outer, bright, inner. The far halves go behind the globe, the near over it.
const RINGS = [
  {
    rx: 97,
    ry: 24,
    width: 4,
    tone: "planet-saturn-ring",
    far: 0.55,
    near: 0.8,
  },
  {
    rx: 88,
    ry: 21.5,
    width: 9,
    tone: "planet-saturn-ring-bright",
    far: 0.7,
    near: 0.92,
  },
  {
    rx: 74,
    ry: 18,
    width: 7,
    tone: "planet-saturn-ring-dim",
    far: 0.6,
    near: 0.85,
  },
];

function Sheet({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 200 200"
      className="absolute inset-0 size-full overflow-visible"
    >
      {children}
    </svg>
  );
}

/** One planet, filling its box's width. `turning` slides its surface round. */
export function PlanetArt({
  kind,
  turning = false,
}: {
  kind: PlanetKind;
  turning?: boolean;
}) {
  const id = useSvgId();
  const d = (n: string) => `${id}-${n}`;
  const u = (n: string) => `url(#${id}-${n})`;
  const { r, shine, rim, layers } = ART[kind];
  // The mid tone of Mercury is `planet-mercury-mid`, and so on.
  const tone = (shade: "light" | "mid" | "edge") =>
    tk(`planet-${kind}-${shade}`);
  const disc = { left: `${(100 - r) / 2}%`, width: `${r}%` };

  return (
    <div className="relative aspect-square w-full" aria-hidden="true">
      <Sheet>
        <defs>
          <radialGradient id={d("body")} cx="0.4" cy="0.38" r="0.7">
            <stop offset="0" stopColor={tone("light")} />
            <stop offset="0.6" stopColor={tone("mid")} />
            <stop offset="1" stopColor={tone("edge")} />
          </radialGradient>
          <radialGradient id={d("shine")} cx="0.34" cy="0.3" r="0.45">
            <stop offset="0" stopColor={tk("star-white")} stopOpacity={shine} />
            <stop offset="1" stopColor={tk("star-white")} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={d("shade")} cx="0.32" cy="0.3" r="0.85">
            <stop
              offset="0.45"
              stopColor={tk("planet-night")}
              stopOpacity="0"
            />
            <stop
              offset="0.78"
              stopColor={tk("planet-night")}
              stopOpacity="0.6"
            />
            <stop
              offset="1"
              stopColor={tk("planet-night")}
              stopOpacity="0.95"
            />
          </radialGradient>
          <filter id={d("soft")} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2.5" />
          </filter>
        </defs>
        {rim && (
          // A quarter arc along the upper left limb.
          <path
            d={`M${100 - r * 0.82} ${100 - r * 0.35} A${r} ${r} 0 0 1 ${100 + r * 0.27} ${100 - r * 0.97}`}
            fill="none"
            stroke={tk(rim.tone)}
            strokeWidth="5"
            opacity={rim.opacity}
            filter={u("soft")}
          />
        )}
        {kind === "saturn" && (
          <g transform="rotate(-16 100 100)" fill="none">
            {RINGS.map((g) => (
              <ellipse
                key={g.rx}
                cx="100"
                cy="100"
                rx={g.rx}
                ry={g.ry}
                stroke={tk(g.tone)}
                strokeWidth={g.width}
                opacity={g.far}
              />
            ))}
          </g>
        )}
        {kind === "uranus" && (
          <ellipse
            cx="100"
            cy="100"
            rx="16"
            ry="94"
            transform="rotate(8 100 100)"
            fill="none"
            stroke={tk("star-blue-white")}
            strokeWidth="1.2"
            opacity="0.4"
          />
        )}
      </Sheet>

      <div
        className="absolute aspect-square overflow-hidden rounded-full"
        style={{ ...disc, top: disc.left }}
      >
        <svg viewBox="0 0 10 10" className="absolute inset-0 size-full">
          <circle cx="5" cy="5" r="5" fill={u("body")} />
        </svg>
        {layers.map((layer, i) => (
          <svg
            key={layer.turn}
            viewBox={`0 ${100 - r} ${HALF * 2} ${r * 2}`}
            className={`absolute top-0 left-0 h-full ${turning ? "planet-spin" : ""}`}
            style={{
              width: `${(HALF / r) * 100}%`,
              animationDuration: `${layer.turn}s`,
            }}
          >
            {layer.noise.map((n, j) => {
              const filter = d(`noise-${i}-${j}`);
              return (
                <g key={filter} opacity={n.opacity}>
                  <filter id={filter} x="0" y="0" width="100%" height="100%">
                    <feTurbulence
                      type="fractalNoise"
                      baseFrequency={n.frequency}
                      numOctaves={n.octaves}
                      seed={n.seed}
                      stitchTiles="stitch"
                    />
                    <feColorMatrix
                      type="matrix"
                      values={`0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${n.gain} 0 0 0 ${n.offset}`}
                      result="patches"
                    />
                    <feFlood style={{ floodColor: tk(n.tone) }} />
                    <feComposite operator="in" in2="patches" />
                  </filter>
                  <rect
                    y="0"
                    width={HALF}
                    height="200"
                    filter={`url(#${filter})`}
                  />
                  <rect
                    x={HALF}
                    y="0"
                    width={HALF}
                    height="200"
                    filter={`url(#${filter})`}
                  />
                </g>
              );
            })}
            {layer.spots && (
              <g filter={u("soft-spot")}>
                <filter
                  id={d("soft-spot")}
                  x="-50%"
                  y="-50%"
                  width="200%"
                  height="200%"
                >
                  <feGaussianBlur stdDeviation="1.2" />
                </filter>
                {[0, HALF].map((shift) =>
                  layer.spots!.map((s, j) => (
                    <ellipse
                      key={`${shift}-${j}`}
                      cx={s.cx + shift}
                      cy={s.cy}
                      rx={s.rx}
                      ry={s.ry}
                      fill={tk(s.tone)}
                      opacity={s.opacity}
                    />
                  )),
                )}
              </g>
            )}
          </svg>
        ))}
        <svg viewBox="0 0 10 10" className="absolute inset-0 size-full">
          <circle cx="5" cy="5" r="5" fill={u("shine")} />
        </svg>
      </div>

      <Sheet>
        <circle cx="100" cy="100" r={r} fill={u("shade")} />
        {kind === "saturn" && (
          <g transform="rotate(-16 100 100)" fill="none">
            {RINGS.map((g) => (
              <path
                key={g.rx}
                d={`M${100 - g.rx} 100 A${g.rx} ${g.ry} 0 0 0 ${100 + g.rx} 100`}
                stroke={tk(g.tone)}
                strokeWidth={g.width}
                opacity={g.near}
              />
            ))}
          </g>
        )}
        {kind === "uranus" && (
          <path
            d="M115 7 A16 94 0 0 1 115 193"
            transform="rotate(8 100 100)"
            fill="none"
            stroke={tk("star-blue-white")}
            strokeWidth="1.2"
            opacity="0.55"
          />
        )}
      </Sheet>
    </div>
  );
}
