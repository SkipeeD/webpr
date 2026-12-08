"use client";

import {
  animate,
  motion,
  useMotionValue,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { useEffect } from "react";
import { useInBrowser } from "@/lib/browser";
import { canShow, place } from "@/lib/depth";
import { LY_PER_POINT, MAX_POINTS } from "@/lib/format";
import {
  CATCH_UP_MS,
  EASE_DIVE,
  EASE_GLIDE,
  EASE_OUT,
  GLIDE,
  prefersReducedMotion,
  REPLAY,
  REVEAL,
} from "@/lib/motion";
import { SkyBackdrop } from "./SkyBackdrop";
import { Spark, tk, useSvgId } from "./svg";

type Kind =
  "moon" | "planet" | "star" | "cluster" | "nebula" | "galaxy" | "redGalaxy";

/** z: depth in points. x, y: offset from the line of sight. size: width. Both in cqmin. */
type Body = {
  kind: Kind;
  z: number;
  x: number;
  y: number;
  size: number;
  turn?: number;
};

// Laid out near to far, like the tiers: our own system first, faint red galaxies at the edge.
// Every object is met once.
const BODIES: Body[] = [
  { kind: "moon", z: -8, x: -26, y: 14, size: 20 },
  { kind: "planet", z: 34, x: 25, y: -17, size: 30, turn: -18 },
  { kind: "moon", z: 66, x: 19, y: 22, size: 9 },
  { kind: "planet", z: 98, x: -29, y: -14, size: 19, turn: 24 },
  { kind: "star", z: 132, x: 24, y: 12, size: 17 },
  { kind: "star", z: 166, x: -19, y: 23, size: 11 },
  { kind: "cluster", z: 202, x: -24, y: -19, size: 34 },
  { kind: "star", z: 236, x: 30, y: -9, size: 21 },
  { kind: "nebula", z: 272, x: 17, y: 19, size: 48, turn: 12 },
  { kind: "cluster", z: 308, x: -31, y: 8, size: 28, turn: 70 },
  { kind: "nebula", z: 344, x: -17, y: -22, size: 44, turn: -35 },
  { kind: "nebula", z: 386, x: 31, y: -6, size: 38, turn: 140 },
  { kind: "galaxy", z: 428, x: -22, y: 15, size: 50, turn: -25 },
  { kind: "galaxy", z: 472, x: 24, y: -18, size: 36, turn: 38 },
  { kind: "galaxy", z: 516, x: 13, y: 23, size: 42, turn: -62 },
  { kind: "redGalaxy", z: 556, x: -27, y: -9, size: 27, turn: 18 },
  { kind: "galaxy", z: 590, x: 29, y: 7, size: 31, turn: 75 },
  { kind: "redGalaxy", z: 628, x: -12, y: 24, size: 22, turn: -40 },
  { kind: "redGalaxy", z: 662, x: 19, y: -21, size: 25, turn: 55 },
  { kind: "redGalaxy", z: 700, x: -23, y: -16, size: 18, turn: -10 },
  { kind: "redGalaxy", z: 736, x: 8, y: 13, size: 15, turn: 30 },
  { kind: "redGalaxy", z: 772, x: -9, y: -7, size: 12, turn: -55 },
  { kind: "redGalaxy", z: 806, x: 14, y: -3, size: 10, turn: 80 },
];

/** Sheets of faint stars between the objects, each seeded differently, for parallax. */
const SHEET_GAP = 36;
const SHEETS = Array.from(
  { length: Math.ceil((MAX_POINTS + 250) / SHEET_GAP) },
  (_, i) => ({ z: i * SHEET_GAP - 70, seed: i + 3 }),
);

function dots(seed: number) {
  let s = seed * 7919;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 22 }, () => ({
    x: rnd() * 200 - 100,
    y: rnd() * 200 - 100,
    r: 0.25 + rnd() * 0.45,
  }));
}

/** On each sheet, this many of the stars flicker. */
const FLICKERING = 3;

/**
 * How each kind of object glows. strength: % of the colour inside. size: the halo's width as a %
 * of the object's box, kept just past what is drawn there (a moon fills 70%, a planet 52%).
 * Moons and planets only reflect light, so theirs hold still.
 */
const HALO: Record<
  Kind,
  { colour: string; strength: number; size: number; motion?: string }
> = {
  moon: { colour: "ink", strength: 16, size: 84 },
  planet: { colour: "scene-orange", strength: 16, size: 66 },
  star: {
    colour: "star-blue-glow",
    strength: 30,
    size: 64,
    motion: "lens-shimmer",
  },
  cluster: { colour: "star-blue-white", strength: 8, size: 60 },
  nebula: {
    colour: "scene-pink",
    strength: 14,
    size: 80,
    motion: "lens-swell",
  },
  galaxy: {
    colour: "scene-yellow",
    strength: 14,
    size: 54,
    motion: "lens-swell",
  },
  redGalaxy: { colour: "scene-red-light", strength: 14, size: 44 },
};

type Props = {
  /** Points scored so far: where the camera should be. */
  depth: number;
  /** Where the camera starts when the eyepiece first opens. */
  from: number;
  /** The reveal was skipped: hurry the rest of the way. */
  hurry?: boolean;
  /** Stay put for now: the eyepiece is still in front. */
  hold?: boolean;
};

/**
 * Inside the eyepiece, for the whole survey. The camera only ever travels forward, by as much as
 * the answer was worth, and waits where it is for the next one. A miss leaves it in place.
 *
 * Each object is its own HTML layer moved with transform and opacity.
 */
export function DeepSky({ depth, from, hurry, hold }: Props) {
  const camera = useMotionValue(from);

  useEffect(() => {
    if (prefersReducedMotion()) {
      camera.set(depth);
      return;
    }
    if (hold) return;
    // Short of zero only ever means we're still arriving through the glass.
    const arriving = camera.get() < 0;
    const [ms, ease] = hurry
      ? [CATCH_UP_MS, EASE_OUT]
      : arriving
        ? [GLIDE.duration, EASE_GLIDE]
        : [REVEAL.travel, EASE_DIVE];
    const travel = animate(camera, depth, {
      duration: ms / 1000,
      ease: [...ease],
    });
    return () => travel.stop();
  }, [camera, depth, hurry, hold]);

  const bn = ((depth * LY_PER_POINT) / 1e9).toFixed(1);

  return (
    <div
      role="img"
      aria-label={`Through the eyepiece, ${bn} billion light-years deep.`}
      data-depth={depth}
      className="@container-[size] absolute inset-0 overflow-hidden bg-sky-0"
    >
      <SkyBackdrop />
      <div className="absolute top-[54%] left-[45%] size-[135cqmin] -translate-1/2">
        <LensField camera={camera} shows={(z) => canShow(z, depth)} />
        {/* The eyepiece rim, printed slightly off-register. */}
        <div className="absolute inset-0 translate-x-2 -translate-y-1.5 rounded-full border-8 border-(--scene-pink) opacity-85" />
        <div className="absolute -inset-1 -translate-x-1.5 translate-y-1.5 rounded-full border-10 border-(--scene-blue)" />
      </div>
    </div>
  );
}

/**
 * The recap's picture: the night's dive replayed once through the lens, coming to rest exactly
 * where it ended.
 */
export function FinalFrame({ depth }: { depth: number }) {
  const inBrowser = useInBrowser();
  const camera = useMotionValue(0);
  const bn = ((depth * LY_PER_POINT) / 1e9).toFixed(1);

  useEffect(() => {
    if (prefersReducedMotion()) {
      camera.set(depth);
      return;
    }
    camera.set(0);
    const replay = animate(camera, depth, {
      delay: REPLAY.delay / 1000,
      duration: REPLAY.ms / 1000,
      ease: [...EASE_DIVE],
    });
    return () => replay.stop();
  }, [camera, depth]);

  return (
    <div
      role="img"
      aria-label={`Tonight's final frame, ${bn} billion light-years deep.`}
      className="relative size-70 max-w-full"
    >
      <div className="absolute inset-0 overflow-hidden rounded-full">
        {/* The lens is 135cqmin wide, so this box keeps the dive's proportions. */}
        <div className="@container-[size] absolute top-1/2 left-1/2 size-[74.07%] -translate-1/2">
          <div className="absolute top-1/2 left-1/2 size-[135cqmin] -translate-1/2">
            {inBrowser && <LensField camera={camera} />}
          </div>
        </div>
      </div>
      <div className="absolute inset-0 translate-x-1 -translate-y-0.5 rounded-full border-4 border-(--scene-pink) opacity-85" />
      <div className="absolute -inset-0.5 -translate-x-1 translate-y-0.5 rounded-full border-[5px] border-(--scene-blue)" />
    </div>
  );
}

/** Everything inside the glass, as seen from the camera's depth. Fills its parent circle. */
function LensField({
  camera,
  shows = () => true,
}: {
  camera: MotionValue<number>;
  /** Which depths to draw. Everything, unless the trip is known. */
  shows?: (z: number) => boolean;
}) {
  return (
    <div className="absolute inset-0 overflow-hidden rounded-full bg-(--scene-lens-deep)">
      {SHEETS.filter((sheet) => shows(sheet.z)).map((sheet) => (
        <Layer key={sheet.z} camera={camera} z={sheet.z} size={120}>
          <Sheet seed={sheet.seed} />
        </Layer>
      ))}
      <span
        aria-hidden="true"
        className="lens-meteor absolute top-[24%] left-[58%] h-px w-[9%] bg-linear-to-r from-transparent to-ink"
      />
      {/* Farthest first, so nearer objects pass in front. */}
      {BODIES.filter((body) => shows(body.z))
        .reverse()
        .map((body) => (
          <Layer key={body.z} camera={camera} {...body}>
            <Glow kind={body.kind} beat={body.z}>
              <Art kind={body.kind} turn={body.turn} />
            </Glow>
          </Layer>
        ))}
    </div>
  );
}

/**
 * One sheet of faint stars. A few of them flicker: those are separate elements, so only their
 * opacity changes and the sheet is never redrawn. They travel with the sheet as the camera moves.
 */
function Sheet({ seed }: { seed: number }) {
  const stars = dots(seed);
  return (
    <div className="relative aspect-square">
      <svg viewBox="-100 -100 200 200" className="block w-full">
        <g fill={tk("ink")} opacity="0.75">
          {stars.slice(FLICKERING).map((d, i) => (
            <circle key={i} cx={d.x} cy={d.y} r={d.r} />
          ))}
        </g>
      </svg>
      {stars.slice(0, FLICKERING).map((d, i) => (
        <span
          key={i}
          className="lens-flicker absolute aspect-square -translate-1/2 rounded-full bg-ink"
          style={{
            left: `${(d.x + 100) / 2}%`,
            top: `${(d.y + 100) / 2}%`,
            // A little larger than its still neighbours, so the flicker can be seen.
            width: `${d.r * 1.3}%`,
            animationDuration: `${2.6 + ((seed * 7 + i * 13) % 34) / 10}s`,
            animationDelay: `-${(seed * 3 + i * 11) % 6}s`,
          }}
        />
      ))}
    </div>
  );
}

/** A soft halo behind an object. Those that move do so each on its own beat. */
function Glow({
  kind,
  beat,
  children,
}: {
  kind: Kind;
  beat: number;
  children: React.ReactNode;
}) {
  const { colour, strength, size, motion = "" } = HALO[kind];
  return (
    <div className="relative">
      <span
        aria-hidden="true"
        className={`absolute rounded-full ${motion}`}
        style={{
          inset: `${(100 - size) / 2}%`,
          background: `radial-gradient(closest-side, color-mix(in srgb, ${tk(colour)} ${strength}%, transparent) 60%, transparent)`,
          animationDelay: `-${Math.abs(beat) % 7}s`,
        }}
      />
      <div className="relative">{children}</div>
    </div>
  );
}

function Layer({
  camera,
  z,
  x = 0,
  y = 0,
  size,
  children,
}: {
  camera: MotionValue<number>;
  z: number;
  x?: number;
  y?: number;
  size: number;
  children: React.ReactNode;
}) {
  const transform = useTransform(camera, (d) => {
    const { scale } = place(d - z);
    return `translate(-50%, -50%) translate(${x * scale}cqmin, ${y * scale}cqmin) scale(${scale})`;
  });
  const opacity = useTransform(camera, (d) => place(d - z).opacity);
  // "inherit", not "visible": that would show through a hidden sky, such as behind the telescope.
  const visibility = useTransform(opacity, (o) =>
    o > 0 ? "inherit" : "hidden",
  );

  return (
    <motion.div
      className="absolute top-1/2 left-1/2"
      style={{ width: `${size}cqmin`, transform, opacity, visibility }}
    >
      {children}
    </motion.div>
  );
}

function Art({ kind, turn = 0 }: { kind: Kind; turn?: number }) {
  const id = useSvgId();
  const glow = (name: string, inner: string, outer: string) => (
    <radialGradient id={`${id}-${name}`}>
      <stop offset="0" stopColor={tk(inner)} />
      <stop offset="0.45" stopColor={tk(outer)} stopOpacity="0.65" />
      <stop offset="1" stopColor={tk(outer)} stopOpacity="0" />
    </radialGradient>
  );
  const fill = (name: string) => `url(#${id}-${name})`;

  return (
    <svg
      viewBox="-100 -100 200 200"
      className="block w-full overflow-visible"
      aria-hidden="true"
    >
      <g transform={`rotate(${turn})`}>
        {kind === "moon" && (
          <>
            <circle r="70" fill={tk("ink")} />
            <g fill={tk("ink-faint")} opacity="0.6">
              <circle cx="-22" cy="-18" r="16" />
              <circle cx="26" cy="12" r="11" />
              <circle cx="-6" cy="34" r="8" />
            </g>
          </>
        )}
        {kind === "planet" && (
          <>
            <circle r="52" fill={tk("scene-orange")} />
            <path
              d="M-50 -14 H50 M-48 16 H48"
              stroke={tk("scene-red")}
              strokeWidth="9"
            />
            <ellipse
              rx="94"
              ry="24"
              fill="none"
              stroke={tk("scene-yellow")}
              strokeWidth="7"
            />
          </>
        )}
        {kind === "star" && (
          <>
            <defs>{glow("star", "star-white", "star-blue-glow")}</defs>
            <circle r="80" fill={fill("star")} />
            <Spark x={0} y={0} s={11} fill={tk("star-spike")} />
          </>
        )}
        {kind === "cluster" && (
          // Loose on purpose: two sparkles among a few faint points.
          <g fill={tk("star-blue-white")}>
            <Spark x={-34} y={-12} s={1.7} />
            <Spark x={30} y={24} s={1.2} />
            <g opacity="0.65">
              <circle cx="14" cy="-38" r="3" />
              <circle cx="-14" cy="36" r="2.2" />
              <circle cx="58" cy="-8" r="1.8" />
            </g>
          </g>
        )}
        {kind === "nebula" && (
          <>
            <defs>
              {glow("rose", "scene-pink", "scene-pink")}
              {glow("blue", "scene-blue-light", "scene-blue")}
              {glow("teal", "star-teal", "star-teal")}
            </defs>
            <ellipse
              cx="-24"
              cy="-8"
              rx="70"
              ry="52"
              fill={fill("rose")}
              opacity="0.8"
            />
            <ellipse
              cx="30"
              cy="16"
              rx="66"
              ry="46"
              fill={fill("blue")}
              opacity="0.85"
            />
            <ellipse
              cx="4"
              cy="-30"
              rx="38"
              ry="28"
              fill={fill("teal")}
              opacity="0.55"
            />
            <g fill={tk("ink")}>
              <Spark x={-12} y={4} s={1.6} />
              <Spark x={34} y={-18} s={1} />
            </g>
          </>
        )}
        {kind === "galaxy" && (
          <>
            <defs>
              {glow("halo", "scene-orange", "scene-red")}
              {glow("core", "ink", "scene-yellow")}
            </defs>
            <ellipse rx="98" ry="36" fill={fill("halo")} />
            <g
              fill="none"
              stroke={tk("scene-pink")}
              strokeWidth="7"
              strokeLinecap="round"
              opacity="0.65"
            >
              <path d="M-80 6 C -46 32 18 26 42 -5" />
              <path d="M80 -6 C 46 -32 -18 -26 -42 5" />
            </g>
            <ellipse rx="46" ry="18" fill={fill("core")} />
          </>
        )}
        {kind === "redGalaxy" && (
          <>
            <defs>{glow("red", "scene-red-light", "scene-crimson")}</defs>
            <ellipse rx="92" ry="34" fill={fill("red")} />
            <ellipse rx="20" ry="9" fill={tk("scene-red-light")} />
          </>
        )}
      </g>
    </svg>
  );
}
