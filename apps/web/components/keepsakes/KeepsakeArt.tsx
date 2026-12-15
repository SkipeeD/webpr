import type { ReactNode } from "react";
import { tk } from "@/components/scenes/svg";
import type { KeepsakeKind } from "@/lib/keepsakes";

// The keepsakes, from the "Keepsakes · achievements" design. Each is drawn on a 64 × 64 field
// with a little overflow, outlined in the astronomer's coat colour.
const INK = tk("scene-coat");
const YELLOW = tk("scene-yellow");
const BLUE = tk("scene-blue");
const BLUE_LIGHT = tk("scene-blue-light");
const PINK = tk("scene-pink");
const NAVY = tk("keepsake-navy");
const CREAM = tk("keepsake-cream");
const BRASS = tk("keepsake-brass");
const PARCHMENT = tk("keepsake-parchment");
const STONE = tk("keepsake-stone");

const ART: Record<KeepsakeKind, { label: string; draw: ReactNode }> = {
  spyglass: {
    label: "a brass spyglass on a small stand",
    draw: (
      <>
        <path d="M22 60 L30 44 L38 60" fill="none" />
        <g transform="rotate(-22 32 36)">
          <rect x="6" y="31" width="18" height="10" rx="2" fill={BRASS} />
          <rect x="23" y="29" width="18" height="14" rx="2" fill={YELLOW} />
          <rect x="40" y="27" width="16" height="18" rx="2" fill={BRASS} />
          <rect x="55" y="29" width="3" height="14" fill={CREAM} />
        </g>
      </>
    ),
  },
  refractor: {
    label: "a long blue refractor telescope on a tripod",
    draw: (
      <>
        <path
          d="M30 34 L17 60 M30 34 L43 60 M30 34 L30 60"
          fill="none"
          strokeWidth="2.5"
        />
        <g transform="rotate(-28 32 30)">
          <rect x="2" y="25" width="10" height="8" rx="2" fill={NAVY} />
          <rect x="11" y="23" width="40" height="12" rx="3" fill={BLUE} />
          <rect x="23" y="23" width="4" height="12" fill={YELLOW} />
          <rect x="49" y="20" width="12" height="18" rx="3" fill={BLUE} />
          <rect x="60" y="21" width="2" height="16" fill={CREAM} />
        </g>
        <circle cx="30" cy="33" r="3.5" fill={NAVY} />
      </>
    ),
  },
  dome: {
    label: "an observatory dome with its slit open",
    draw: (
      <>
        <rect x="10" y="36" width="44" height="22" fill={NAVY} />
        <path d="M10 37 A22 22 0 0 1 54 37 Z" fill={BLUE_LIGHT} />
        <rect x="29" y="16" width="6" height="21" fill={YELLOW} />
        <rect x="27" y="45" width="10" height="13" fill={YELLOW} />
        <path d="M6 58 L58 58" fill="none" />
      </>
    ),
  },
  lantern: {
    label: "a red-glass night lantern",
    draw: (
      <>
        <path d="M25 14 A7 7 0 0 1 39 14" fill="none" />
        <rect x="21" y="14" width="22" height="6" rx="1" fill={NAVY} />
        <rect x="23" y="20" width="18" height="28" fill={PINK} />
        <path d="M29 20 L29 48 M35 20 L35 48" fill="none" strokeWidth="1.5" />
        <rect x="21" y="48" width="22" height="10" rx="1" fill={NAVY} />
      </>
    ),
  },
  thermos: {
    label: "a thermos of something hot",
    draw: (
      <>
        <path
          d="M26 8 C24 4 28 2 26 -1 M34 8 C32 4 36 2 34 -1"
          fill="none"
          strokeWidth="1.5"
        />
        <rect x="20" y="9" width="24" height="9" rx="2" fill={YELLOW} />
        <rect x="22" y="18" width="20" height="40" rx="5" fill={BLUE} />
        <rect x="22" y="30" width="20" height="6" fill={PINK} />
      </>
    ),
  },
  chart: {
    label: "a folded star chart",
    draw: (
      <>
        <path
          d="M6 20 L22 15 L42 20 L58 15 L58 53 L42 58 L22 53 L6 58 Z"
          fill={NAVY}
        />
        <path d="M22 15 L22 53 M42 20 L42 58" fill="none" strokeWidth="1.5" />
        <path
          d="M13 30 L19 40 L30 33 L36 44 L50 30"
          fill="none"
          stroke={PINK}
          strokeWidth="1.5"
        />
        <g fill={YELLOW} stroke="none">
          <circle cx="13" cy="30" r="2" />
          <circle cx="19" cy="40" r="2" />
          <circle cx="30" cy="33" r="2" />
          <circle cx="36" cy="44" r="2" />
          <circle cx="50" cy="30" r="2.4" />
        </g>
      </>
    ),
  },
  logbook: {
    label: "a pink observing logbook with a ribbon",
    draw: (
      <>
        <rect x="14" y="10" width="36" height="48" rx="2" fill={PINK} />
        <rect x="14" y="10" width="7" height="48" fill={NAVY} />
        <rect x="27" y="20" width="18" height="11" fill={CREAM} />
        <path d="M40 58 L40 64 L43 61 L46 64 L46 58" fill={YELLOW} />
      </>
    ),
  },
  astrolabe: {
    label: "a brass astrolabe",
    draw: (
      <>
        <circle cx="32" cy="9" r="4" fill="none" />
        <circle cx="32" cy="35" r="22" fill={BRASS} />
        <circle cx="32" cy="35" r="15" fill={YELLOW} />
        <path
          d="M32 13 L32 57 M10 35 L54 35 M21 24 L43 46"
          fill="none"
          strokeWidth="1.5"
        />
        <circle cx="32" cy="35" r="3" fill={INK} />
      </>
    ),
  },
  sextant: {
    label: "a navigator’s sextant",
    draw: (
      <>
        <path d="M32 10 L10 48 Q32 60 54 48 Z" fill={BRASS} />
        <path d="M32 22 L19 44 Q32 51 45 44 Z" fill={PARCHMENT} />
        <path d="M32 10 L40 52" fill="none" strokeWidth="2.5" />
        <rect x="44" y="18" width="12" height="6" rx="1" fill={BLUE} />
      </>
    ),
  },
  moon: {
    label: "the Moon, cratered and pale",
    draw: (
      <>
        <circle cx="32" cy="34" r="22" fill={CREAM} />
        <path
          d="M38 13 A22 22 0 0 1 38 55 A26 26 0 0 0 38 13 Z"
          fill={PARCHMENT}
          stroke="none"
        />
        <circle cx="24" cy="28" r="5" fill={PARCHMENT} strokeWidth="1.5" />
        <circle cx="34" cy="44" r="3.5" fill={PARCHMENT} strokeWidth="1.5" />
        <circle cx="20" cy="42" r="2.5" fill={PARCHMENT} strokeWidth="1.5" />
      </>
    ),
  },
  ringed: {
    label: "a ringed planet",
    draw: (
      <>
        <path
          d="M5 40 C5 30 59 22 59 30"
          fill="none"
          stroke={PINK}
          strokeWidth="4"
        />
        <circle cx="32" cy="33" r="15" fill={YELLOW} />
        <path d="M19 29 Q32 25 45 29" fill="none" strokeWidth="1.5" />
        <path
          d="M59 30 C59 40 5 46 5 40"
          fill="none"
          stroke={PINK}
          strokeWidth="4"
        />
      </>
    ),
  },
  comet: {
    label: "a comet with a long tail",
    draw: (
      <>
        <path d="M39 17 L4 56 L46 27 Z" fill={BLUE_LIGHT} />
        <path d="M41 22 L14 54 L44 26 Z" fill={PINK} stroke="none" />
        <circle cx="45" cy="19" r="8" fill={CREAM} />
      </>
    ),
  },
  nebula: {
    label: "a pink and blue nebula",
    draw: (
      <>
        <path
          d="M10 38 C6 24 20 12 32 18 C42 8 58 18 54 32 C62 44 46 58 34 50 C22 60 6 52 10 38 Z"
          fill={PINK}
        />
        <path
          d="M22 36 C20 28 30 24 34 30 C42 26 46 36 40 40 C40 48 26 46 22 36 Z"
          fill={BLUE_LIGHT}
        />
        <g fill={YELLOW} stroke="none">
          <circle cx="30" cy="34" r="2.4" />
          <circle cx="46" cy="22" r="1.6" />
          <circle cx="16" cy="44" r="1.6" />
        </g>
      </>
    ),
  },
  spiral: {
    label: "a spiral galaxy",
    draw: (
      <>
        <g fill="none" stroke={BLUE_LIGHT} strokeWidth="5">
          <path d="M32 34 C32 24 46 22 50 32 C54 44 40 54 26 50" />
          <path d="M32 34 C32 44 18 46 14 36 C10 24 24 14 38 18" />
        </g>
        <g fill="none" strokeWidth="1.5">
          <path d="M32 34 C32 24 46 22 50 32 C54 44 40 54 26 50" />
          <path d="M32 34 C32 44 18 46 14 36 C10 24 24 14 38 18" />
        </g>
        <circle cx="32" cy="34" r="6" fill={YELLOW} />
      </>
    ),
  },
  quasar: {
    label: "a quasar firing twin jets",
    draw: (
      <>
        <path
          d="M30 6 L34 6 L33 22 L31 22 Z M30 62 L34 62 L33 46 L31 46 Z"
          fill={PINK}
        />
        <ellipse cx="32" cy="34" rx="22" ry="7" fill={YELLOW} />
        <ellipse cx="32" cy="34" rx="11" ry="3.5" fill={PINK} />
        <circle cx="32" cy="34" r="4" fill={CREAM} />
      </>
    ),
  },
  meteorite: {
    label: "a meteorite on a little plinth",
    draw: (
      <>
        <path
          d="M14 40 C10 30 18 18 30 20 C40 14 54 22 50 34 C54 44 42 50 32 48 C22 52 14 48 14 40 Z"
          fill={STONE}
        />
        <g fill={PARCHMENT} stroke="none">
          <circle cx="24" cy="32" r="3" />
          <circle cx="38" cy="28" r="2" />
          <circle cx="40" cy="40" r="3" />
        </g>
        <rect x="18" y="50" width="28" height="8" fill={NAVY} />
      </>
    ),
  },
  dish: {
    label: "a radio telescope dish",
    draw: (
      <>
        <path d="M26 40 L38 40 L42 58 L22 58 Z" fill={NAVY} />
        <g transform="rotate(-25 32 28)">
          <path d="M8 24 Q32 46 56 24 Z" fill={CREAM} />
          <path d="M32 34 L32 12" fill="none" />
          <circle cx="32" cy="11" r="2.5" fill={PINK} />
        </g>
      </>
    ),
  },
  pulsar: {
    label: "a pulsar sweeping its beams",
    draw: (
      <>
        <path d="M32 34 L58 8 L48 6 Z M32 34 L6 60 L16 62 Z" fill={PINK} />
        <g fill="none" stroke={BLUE_LIGHT}>
          <path d="M18 22 A18 18 0 0 1 46 20" />
          <path d="M46 46 A18 18 0 0 1 18 48" />
        </g>
        <circle cx="32" cy="34" r="7" fill={CREAM} />
      </>
    ),
  },
  golddisc: {
    label: "a golden disc, grooved",
    draw: (
      <>
        <circle cx="32" cy="34" r="24" fill={YELLOW} />
        <g fill="none" stroke={BRASS} strokeWidth="1.2">
          <circle cx="32" cy="34" r="19" />
          <circle cx="32" cy="34" r="15" />
        </g>
        <circle cx="32" cy="34" r="8" fill={BRASS} />
        <circle cx="32" cy="34" r="2" fill={INK} />
      </>
    ),
  },
  whitedwarf: {
    label: "a white dwarf, small and fierce",
    draw: (
      <>
        <circle cx="32" cy="34" r="20" fill={tk("star-blue-white")} />
        <circle cx="32" cy="34" r="10" fill={CREAM} />
        <path
          d="M32 6 L32 14 M32 54 L32 62 M4 34 L12 34 M52 34 L60 34"
          fill="none"
          strokeWidth="1.5"
        />
      </>
    ),
  },
  neutron: {
    label: "a neutron star in its magnetic field",
    draw: (
      <>
        <g fill="none" stroke={BLUE_LIGHT}>
          <ellipse cx="22" cy="34" rx="10" ry="16" />
          <ellipse cx="42" cy="34" rx="10" ry="16" />
        </g>
        <path
          d="M31 4 L33 4 L33 26 L31 26 Z M31 42 L33 42 L33 64 L31 64 Z"
          fill={PINK}
        />
        <circle cx="32" cy="34" r="6" fill={BLUE} />
      </>
    ),
  },
  blackhole: {
    label: "a black hole with a glowing disc",
    draw: (
      <>
        <ellipse cx="32" cy="38" rx="28" ry="8" fill={YELLOW} />
        <ellipse cx="32" cy="38" rx="18" ry="4.5" fill={PINK} />
        <circle cx="32" cy="34" r="11" fill={INK} />
        <path
          d="M15 34 A17 15 0 0 1 49 34"
          fill="none"
          stroke={YELLOW}
          strokeWidth="3"
        />
      </>
    ),
  },
  supernova: {
    label: "a supernova bursting",
    draw: (
      <>
        <path
          d="M32 2 L37 22 L56 12 L44 30 L62 36 L42 40 L50 60 L32 46 L14 60 L22 40 L2 36 L20 30 L8 12 L27 22 Z"
          fill={YELLOW}
        />
        <path
          d="M32 18 L36 28 L46 28 L38 36 L42 46 L32 40 L22 46 L26 36 L18 28 L28 28 Z"
          fill={PINK}
        />
        <circle cx="32" cy="34" r="4" fill={CREAM} />
      </>
    ),
  },
  merger: {
    label: "two black holes, one swallowing the other",
    draw: (
      <>
        <path
          d="M8 40 C14 20 50 18 56 34"
          fill="none"
          stroke={PINK}
          strokeWidth="3"
        />
        <circle cx="24" cy="36" r="12" fill={INK} />
        <circle cx="46" cy="30" r="6" fill={INK} />
        <path
          d="M12 36 A12 12 0 0 1 36 36"
          fill="none"
          stroke={YELLOW}
          strokeWidth="2.5"
        />
        <path d="M40 30 A6 6 0 0 1 52 30" fill="none" stroke={YELLOW} />
      </>
    ),
  },
  mug: {
    label: "a starry mug, steaming",
    draw: (
      <>
        <path
          d="M22 18 C20 12 26 10 24 4 M32 18 C30 12 36 10 34 4"
          fill="none"
          strokeWidth="1.5"
        />
        <path d="M44 30 C54 30 54 46 44 46" fill="none" strokeWidth="3" />
        <rect x="16" y="22" width="28" height="36" rx="3" fill={PINK} />
        <path
          d="M30 32 L32 37 L37 37 L33 40 L35 45 L30 42 L25 45 L27 40 L23 37 L28 37 Z"
          fill={YELLOW}
          strokeWidth="1.2"
        />
      </>
    ),
  },
  chair: {
    label: "a folding camp chair",
    draw: (
      <>
        <path d="M16 18 L46 18 L50 38 L14 38 Z" fill={BLUE_LIGHT} />
        <path d="M14 38 L50 38 L48 45 L16 45 Z" fill={BLUE} />
        <path d="M18 45 L46 60 M46 45 L18 60" fill="none" strokeWidth="2.5" />
      </>
    ),
  },
  calendar: {
    label: "a tear-off calendar at 100",
    draw: (
      <>
        <rect x="12" y="14" width="40" height="44" rx="2" fill={CREAM} />
        <rect x="12" y="14" width="40" height="11" fill={PINK} />
        <path d="M22 10 L22 18 M42 10 L42 18" fill="none" strokeWidth="3" />
        <text
          x="32"
          y="50"
          textAnchor="middle"
          fontFamily="var(--font-mono)"
          fontSize="16"
          fontWeight="500"
          fill={INK}
          stroke="none"
        >
          100
        </text>
      </>
    ),
  },
  blanket: {
    label: "a stack of folded blankets",
    draw: (
      <>
        <rect x="8" y="46" width="48" height="12" rx="3" fill={BLUE} />
        <rect x="11" y="34" width="42" height="12" rx="3" fill={PINK} />
        <rect x="14" y="22" width="36" height="12" rx="3" fill={YELLOW} />
        <path
          d="M14 52 L50 52 M17 40 L47 40 M20 28 L44 28"
          fill="none"
          strokeWidth="1"
          strokeDasharray="2 2"
        />
      </>
    ),
  },
  // Not from the design board: the keepsakes added since, drawn in the same hand.
  firstlight: {
    label: "a small sun rising over a dark horizon",
    draw: (
      <>
        <path
          d="M32 6 L32 13 M11 16 L16 21 M53 16 L48 21 M3 34 L10 34 M61 34 L54 34"
          fill="none"
        />
        <path d="M10 46 A22 22 0 0 1 54 46 Z" fill={YELLOW} />
        <rect x="4" y="46" width="56" height="12" fill={NAVY} />
        <path d="M20 52 L44 52" fill="none" stroke={CREAM} strokeWidth="1.5" />
      </>
    ),
  },
  campfire: {
    label: "a campfire on crossed logs",
    draw: (
      <>
        <path
          d="M32 8 C44 22 47 34 40 44 C36 49 27 49 24 44 C17 35 22 27 28 20 C28 27 31 29 33 27 C35 22 34 14 32 8 Z"
          fill={PINK}
        />
        <path
          d="M32 28 C38 35 39 41 35 45 C31 47 26 44 27 40 C28 36 32 34 32 28 Z"
          fill={YELLOW}
        />
        <rect
          x="8"
          y="49"
          width="48"
          height="8"
          rx="4"
          fill={BRASS}
          transform="rotate(-9 32 53)"
        />
        <rect
          x="8"
          y="49"
          width="48"
          height="8"
          rx="4"
          fill={BRASS}
          transform="rotate(9 32 53)"
        />
      </>
    ),
  },
  alarm: {
    label: "a twin-bell alarm clock",
    draw: (
      <>
        <circle cx="15" cy="17" r="7" fill={YELLOW} />
        <circle cx="49" cy="17" r="7" fill={YELLOW} />
        <path d="M20 53 L15 60 M44 53 L49 60" fill="none" />
        <circle cx="32" cy="36" r="19" fill={CREAM} />
        <path d="M32 36 L32 24 M32 36 L41 41" fill="none" />
        <circle cx="32" cy="36" r="2" fill={INK} />
        <path
          d="M32 20 L32 22 M48 36 L46 36 M32 52 L32 50 M16 36 L18 36"
          fill="none"
          strokeWidth="1.5"
        />
      </>
    ),
  },
  atlas: {
    label: "a thick star atlas with a gold star on its cover",
    draw: (
      <>
        <rect x="12" y="6" width="40" height="50" rx="3" fill={BLUE} />
        <rect x="12" y="6" width="8" height="50" rx="2" fill={NAVY} />
        <path d="M52 10 L57 10 L57 53 L52 53" fill={CREAM} />
        <polygon
          points="36,16 39,25 48,25 41,31 44,40 36,34 28,40 31,31 24,25 33,25"
          fill={YELLOW}
        />
        <path d="M26 47 L46 47" fill="none" stroke={CREAM} strokeWidth="1.5" />
      </>
    ),
  },
  prism: {
    label: "a glass prism splitting a beam of light",
    draw: (
      <>
        <path d="M30 12 L48 48 L12 48 Z" fill={BLUE_LIGHT} />
        <path d="M2 36 L23 33" fill="none" stroke={CREAM} strokeWidth="2.5" />
        <path d="M39 38 L62 26" fill="none" stroke={PINK} strokeWidth="3" />
        <path d="M40 41 L62 40" fill="none" stroke={YELLOW} strokeWidth="3" />
        <path d="M39 44 L62 54" fill="none" stroke={BLUE} strokeWidth="3" />
      </>
    ),
  },
  // Not from the design board: the dev keepsake, drawn to match the brass instruments.
  key: {
    label: "a brass observatory key with a pink tag",
    draw: (
      <>
        {/* The tag's cord runs behind the ring, through the hole, and over the front. */}
        <path d="M21 36 C17 42 14 46 14 51" fill="none" strokeWidth="1.5" />
        <g transform="translate(4 -6) rotate(-35 32 33)">
          <rect x="42" y="33" width="5" height="10" fill={BRASS} />
          <rect x="51" y="33" width="5" height="7" fill={BRASS} />
          <rect x="25" y="29" width="35" height="6" rx="1.5" fill={YELLOW} />
          <circle cx="16" cy="32" r="11" fill={BRASS} />
          <circle cx="16" cy="32" r="4.5" fill={CREAM} />
        </g>
        <path d="M21 36 C19 39 17 40 16 41" fill="none" strokeWidth="1.5" />
        <path d="M7 51 L19 48.5 L21.5 59 L9.5 61.5 Z" fill={PINK} />
        <circle cx="14" cy="51.6" r="1.4" fill={CREAM} strokeWidth="1" />
      </>
    ),
  },
};

/** What a keepsake looks like, for screen readers. */
export const keepsakeLabel = (kind: KeepsakeKind, kept: boolean) =>
  `${kept ? "" : "Not yet kept: the outline of "}${ART[kind].label}`;

/**
 * One keepsake drawing. Not yet kept, it is only a dashed outline. Pass `decorative` when a
 * surrounding control already names it.
 */
export function KeepsakeArt({
  kind,
  kept = true,
  decorative = false,
  className = "",
}: {
  kind: KeepsakeKind;
  kept?: boolean;
  decorative?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="-2 -4 68 70"
      className={`block size-full overflow-visible ${kept ? "" : "keepsake-unkept"} ${className}`}
      {...(decorative
        ? { "aria-hidden": true }
        : { role: "img", "aria-label": keepsakeLabel(kind, kept) })}
    >
      <g
        stroke={INK}
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {ART[kind].draw}
      </g>
    </svg>
  );
}
