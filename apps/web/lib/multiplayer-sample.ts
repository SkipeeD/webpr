import type { BodyKind } from "@/components/multiplayer/CelestialBody";

// Static sample of one observatory game (the last round), from the "Multiplayer · atlas"
// designs. Replace with live state from the observatory WebSocket.

export type PhaseId =
  "lobby" | "round" | "reveal" | "supernova" | "remnants" | "merger";
export const PHASE_ORDER: PhaseId[] = [
  "lobby",
  "round",
  "reveal",
  "supernova",
  "remnants",
  "merger",
];

export type Tone = "live" | "done" | "hit" | "lead";

/** A player's seat never changes during a game: the stars change around it. */
export type Seat = {
  name: string;
  you?: boolean;
  x: number;
  y: number;
  tilt: number;
};

export type StarState = {
  kind: BodyKind;
  mass: number;
  /** Rendered diameter in px on desktop. */
  size: number;
  label: string;
  text?: string;
  typing?: boolean;
  meta?: string;
  tone?: Tone;
  inBlast?: boolean;
  dim?: boolean;
  /** Pulled into another black hole: name of the one that swallowed it. */
  swallowedBy?: string;
};

export type Phase = {
  overline: (code: string) => string;
  title: [string, string] | [string, string, string];
  sub?: string;
  rings?: "supernova" | "merger";
  glow?: "none" | "supernova";
  /** How long the phase holds before the next one, in ms. Undefined: waits for the player. */
  holdMs?: number;
  stars: Record<string, StarState>;
};

export const ROUNDS = 6;

export const SEATS: Seat[] = [
  { name: "You", you: true, x: 50, y: 58, tilt: -1.5 },
  { name: "Mira", x: 16, y: 50, tilt: 1 },
  { name: "Tomás", x: 31, y: 34, tilt: -1 },
  { name: "Ioana", x: 69, y: 34, tilt: 1.5 },
  { name: "Dev", x: 84, y: 50, tilt: -2 },
  { name: "Sam", x: 26, y: 80, tilt: 1 },
];

const giant = (
  kind: "redGiant" | "supergiant" | "critical",
  mass: number,
  bonus = 0,
) =>
  Math.round(
    (kind === "redGiant" ? 84 : 120) +
      mass * (kind === "redGiant" ? 6 : 4) +
      bonus,
  );

export const PHASES: Record<PhaseId, Phase> = {
  lobby: {
    overline: (code) => `Observatory ${code} — 5 of 6 ready — ${ROUNDS} rounds`,
    title: ["Every star begins as", "a cloud"],
    stars: {
      You: {
        kind: "nebula",
        mass: 1,
        size: 150,
        label: "ready · signature",
        text: "moon",
      },
      Mira: {
        kind: "nebula",
        mass: 1,
        size: 150,
        label: "ready · signature",
        text: "rings",
      },
      Tomás: {
        kind: "nebula",
        mass: 1,
        size: 150,
        label: "ready · signature",
        text: "comet tail",
      },
      Ioana: {
        kind: "nebula",
        mass: 1,
        size: 150,
        label: "ready · signature",
        text: "satellites",
      },
      Dev: {
        kind: "nebula",
        mass: 1,
        size: 150,
        label: "ready · signature",
        text: "moon",
      },
      Sam: {
        kind: "nebula",
        mass: 1,
        size: 150,
        label: "joining…",
        typing: true,
        tone: "live",
        dim: true,
      },
    },
  },
  round: {
    overline: (code) =>
      `Observatory ${code} — round 6 of ${ROUNDS} — the supernova round`,
    title: ["Name a bone in the", "human body"],
    stars: {
      You: {
        kind: "supergiant",
        mass: 21,
        size: giant("supergiant", 21),
        label: "typing…",
        text: "Hyo",
        typing: true,
        tone: "live",
      },
      Mira: {
        kind: "supergiant",
        mass: 17,
        size: giant("supergiant", 17),
        label: "logged",
        text: "Stapes",
      },
      Tomás: {
        kind: "redGiant",
        mass: 6.5,
        size: giant("redGiant", 6.5),
        label: "typing…",
        text: "Clavi",
        typing: true,
        tone: "live",
      },
      Ioana: {
        kind: "supergiant",
        mass: 9,
        size: giant("supergiant", 9),
        label: "typing…",
        text: "Fem",
        typing: true,
        tone: "live",
      },
      Dev: {
        kind: "redGiant",
        mass: 4,
        size: giant("redGiant", 4),
        label: "logged",
        text: "Femur",
      },
      Sam: {
        kind: "redGiant",
        mass: 2.5,
        size: giant("redGiant", 2.5),
        label: "thinking…",
        typing: true,
        tone: "live",
      },
    },
  },
  reveal: {
    overline: () => `Round 6 of ${ROUNDS} — answers in`,
    title: ["Your supergiant", "reaches critical"],
    holdMs: 4000,
    stars: {
      You: {
        kind: "critical",
        mass: 25,
        size: giant("critical", 25, 20),
        label: "Galaxy · +4 M☉",
        text: "Hyoid",
        meta: "rarest · 25 M☉",
        tone: "lead",
      },
      Mira: {
        kind: "supergiant",
        mass: 20,
        size: giant("supergiant", 20),
        label: "Nebula · +3 M☉",
        text: "Stapes",
        meta: "20 M☉ · on the black-hole line",
      },
      Tomás: {
        kind: "redGiant",
        mass: 8.5,
        size: giant("redGiant", 8.5),
        label: "Interstellar · +2 M☉",
        text: "Clavicle",
      },
      Ioana: {
        kind: "supergiant",
        mass: 9.5,
        size: giant("supergiant", 9.5),
        label: "Orbit · +0.5 M☉",
        text: "Femur",
        meta: "in the blast · 9.5 M☉",
        tone: "hit",
        inBlast: true,
      },
      Dev: {
        kind: "redGiant",
        mass: 4.5,
        size: giant("redGiant", 4.5),
        label: "Orbit · +0.5 M☉",
        text: "Femur",
        meta: "in the blast · 4.5 M☉",
        tone: "hit",
        inBlast: true,
      },
      Sam: {
        kind: "redGiant",
        mass: 3,
        size: giant("redGiant", 3),
        label: "Orbit · +0.5 M☉",
        text: "Skull",
        meta: "in the blast · 3 M☉",
        tone: "hit",
        inBlast: true,
      },
    },
  },
  supernova: {
    overline: () => "Round 6 — core collapse",
    title: ["", "Hyoid", "goes supernova"],
    sub: "the rarest blast strips 2 M☉ from every Orbit answer · Mira goes supernova too",
    rings: "supernova",
    glow: "supernova",
    holdMs: 4000,
    stars: {
      You: {
        kind: "supernova",
        mass: 25,
        size: 300,
        label: "rarest · supernova",
        text: "Hyoid",
        meta: "core collapsing · 25 M☉",
        tone: "lead",
      },
      Mira: {
        kind: "supernova",
        mass: 20,
        size: 190,
        label: "supernova · 20 M☉",
        text: "Stapes",
        meta: "core collapsing",
        tone: "lead",
      },
      Tomás: {
        kind: "redGiant",
        mass: 8.5,
        size: 130,
        label: "safe · +2 M☉",
        text: "Clavicle",
        meta: "shedding its shell · 8.5 M☉",
      },
      Ioana: {
        kind: "scorched",
        mass: 7.5,
        size: 150,
        label: "−2 M☉ · fizzled",
        text: "Femur",
        meta: "9.5 → 7.5 M☉ · no supernova",
        tone: "hit",
      },
      Dev: {
        kind: "scorched",
        mass: 2.5,
        size: 120,
        label: "−2 M☉",
        text: "Femur",
        meta: "4.5 → 2.5 M☉",
        tone: "hit",
      },
      Sam: {
        kind: "scorched",
        mass: 1,
        size: 110,
        label: "−2 M☉",
        text: "Skull",
        meta: "3 → 1 M☉",
        tone: "hit",
      },
    },
  },
  remnants: {
    overline: (code) => `Observatory ${code} — remnants`,
    title: ["Two", "black holes", "formed"],
    sub: "the rarer last answer swallows the other",
    holdMs: 3000,
    stars: {
      You: {
        kind: "blackHole",
        mass: 25,
        size: 240,
        label: "black hole",
        text: "Hyoid",
        meta: "black hole · 25 M☉",
        tone: "lead",
      },
      Mira: {
        kind: "blackHole",
        mass: 20,
        size: 200,
        label: "black hole",
        text: "Stapes",
        meta: "black hole · 20 M☉",
        tone: "lead",
      },
      Tomás: {
        kind: "planetary",
        mass: 8.5,
        size: 150,
        label: "3rd",
        text: "Clavicle",
        meta: "white dwarf in a planetary nebula · 8.5 M☉",
      },
      Ioana: {
        kind: "whiteDwarf",
        mass: 7.5,
        size: 110,
        label: "4th",
        text: "Femur",
        meta: "white dwarf · 7.5 M☉ · fizzled",
      },
      Dev: {
        kind: "whiteDwarf",
        mass: 2.5,
        size: 100,
        label: "5th",
        text: "Femur",
        meta: "white dwarf · 2.5 M☉",
      },
      Sam: {
        kind: "whiteDwarf",
        mass: 1,
        size: 90,
        label: "6th",
        text: "Skull",
        meta: "white dwarf · 1 M☉",
      },
    },
  },
  merger: {
    overline: (code) => `Observatory ${code} — final sky`,
    title: ["Your black hole", "swallows Mira"],
    sub: "Hyoid was rarer than Stapes · her 20 M☉ is yours",
    rings: "merger",
    stars: {
      You: {
        kind: "blackHole",
        mass: 45,
        size: 300,
        label: "1st · swallowed Mira",
        text: "Hyoid",
        meta: "black hole · 45 M☉",
        tone: "lead",
      },
      Mira: {
        kind: "blackHole",
        mass: 20,
        size: 200,
        label: "2nd · swallowed",
        text: "Stapes",
        meta: "black hole · 20 M☉",
        swallowedBy: "You",
      },
      Tomás: {
        kind: "planetary",
        mass: 8.5,
        size: 150,
        label: "3rd",
        text: "Clavicle",
        meta: "white dwarf in a planetary nebula · 8.5 M☉",
      },
      Ioana: {
        kind: "whiteDwarf",
        mass: 7.5,
        size: 110,
        label: "4th",
        text: "Femur",
        meta: "white dwarf · 7.5 M☉ · fizzled",
      },
      Dev: {
        kind: "whiteDwarf",
        mass: 2.5,
        size: 100,
        label: "5th",
        text: "Femur",
        meta: "white dwarf · 2.5 M☉",
      },
      Sam: {
        kind: "whiteDwarf",
        mass: 1,
        size: 90,
        label: "6th",
        text: "Skull",
        meta: "white dwarf · 1 M☉",
      },
    },
  },
};
