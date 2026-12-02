import type { Player } from "@/components/multiplayer/PlayerStar";

// Static sample data for the observatory screens, from the "Multiplayer · atlas" designs.
// Replace with live state from the observatory WebSocket.

export const ROOM = { code: "K7Q2", rounds: 6, signature: "moon" };

const TILTS = [-1.5, 1, -1, 1.5, -2, 1];
const tilt = (i: number) => TILTS[i % TILTS.length];

export const LOBBY: Player[] = (
  [
    ["You", 50, 54, "moon", true],
    ["Mira", 18, 46, "rings", true],
    ["Tomás", 33, 70, "comet tail", true],
    ["Ioana", 67, 70, "satellites", true],
    ["Dev", 82, 46, "moon", true],
    ["Sam", 84, 80, "", false],
  ] as const
).map(([name, x, y, signature, ready], i) => ({
  name,
  you: name === "You",
  x,
  y,
  kind: "nebula",
  mass: 1,
  size: 150,
  label: ready ? "ready · signature" : "joining…",
  text: signature,
  typing: !ready,
  tone: ready ? "done" : "live",
  dim: !ready,
  tilt: tilt(i),
}));

const giantSize = (kind: string, mass: number, bonus = 0) =>
  Math.round(
    (kind === "redGiant" ? 84 : 120) +
      mass * (kind === "redGiant" ? 6 : 4) +
      bonus,
  );

export const ROUND: Player[] = (
  [
    ["You", 50, 56, "supergiant", 21, "typing…", "Hyo", true],
    ["Mira", 15, 50, "supergiant", 17, "logged", "Stapes", false],
    ["Tomás", 30, 33, "redGiant", 6.5, "typing…", "Clavi", true],
    ["Ioana", 70, 33, "supergiant", 9, "typing…", "Fem", true],
    ["Dev", 86, 50, "redGiant", 4, "logged", "Femur", false],
    ["Sam", 24, 80, "redGiant", 2.5, "thinking…", "", true],
  ] as const
).map(([name, x, y, kind, mass, label, text, typing], i) => ({
  name,
  you: name === "You",
  x,
  y,
  kind,
  mass,
  size: giantSize(kind, mass),
  label,
  text,
  typing,
  tone: typing ? "live" : "done",
  tilt: tilt(i),
}));

export const REVEAL: Player[] = (
  [
    [
      "You",
      50,
      54,
      "critical",
      25,
      "Galaxy · +4 M☉",
      "Hyoid",
      "rarest · 25 M☉",
      false,
    ],
    [
      "Mira",
      15,
      50,
      "supergiant",
      20,
      "Nebula · +3 M☉",
      "Stapes",
      "20 M☉ · on the black-hole line",
      false,
    ],
    [
      "Tomás",
      30,
      33,
      "redGiant",
      8.5,
      "Interstellar · +2 M☉",
      "Clavicle",
      "red giant · 8.5 M☉",
      false,
    ],
    [
      "Ioana",
      70,
      33,
      "supergiant",
      9.5,
      "Orbit · +0.5 M☉",
      "Femur",
      "in the blast · 9.5 M☉",
      true,
    ],
    [
      "Dev",
      86,
      50,
      "redGiant",
      4.5,
      "Orbit · +0.5 M☉",
      "Femur",
      "in the blast · 4.5 M☉",
      true,
    ],
    [
      "Sam",
      24,
      76,
      "redGiant",
      3,
      "Orbit · +0.5 M☉",
      "Skull",
      "in the blast · 3 M☉",
      true,
    ],
  ] as const
).map(([name, x, y, kind, mass, label, text, meta, hit], i) => ({
  name,
  you: name === "You",
  x,
  y,
  kind,
  mass,
  size: giantSize(kind, mass, name === "You" ? 20 : 0),
  label,
  text,
  meta,
  tone: hit ? "hit" : name === "You" ? "lead" : "done",
  inBlast: hit,
  tilt: tilt(i),
}));

export const SUPERNOVA: Player[] = (
  [
    [
      "You",
      50,
      56,
      "supernova",
      25,
      300,
      "rarest · supernova",
      "Hyoid",
      "core collapsing · 25 M☉",
      "lead",
    ],
    [
      "Mira",
      15,
      48,
      "supernova",
      20,
      190,
      "supernova · 20 M☉",
      "Stapes",
      "core collapsing",
      "lead",
    ],
    [
      "Tomás",
      30,
      28,
      "redGiant",
      8.5,
      130,
      "safe · +2 M☉",
      "Clavicle",
      "shedding its shell · 8.5 M☉",
      "done",
    ],
    [
      "Ioana",
      70,
      28,
      "scorched",
      7.5,
      150,
      "−2 M☉ · fizzled",
      "Femur",
      "9.5 → 7.5 M☉ · no supernova",
      "hit",
    ],
    [
      "Dev",
      86,
      52,
      "scorched",
      2.5,
      120,
      "−2 M☉",
      "Femur",
      "4.5 → 2.5 M☉",
      "hit",
    ],
    ["Sam", 24, 80, "scorched", 1, 110, "−2 M☉", "Skull", "3 → 1 M☉", "hit"],
  ] as const
).map(([name, x, y, kind, mass, size, label, text, meta, tone], i) => ({
  name,
  you: name === "You",
  x,
  y,
  kind,
  mass,
  size,
  label,
  text,
  meta,
  tone,
  tilt: [-1.5, 1, -1, 3, -3, 2.5][i],
}));

export const REMNANTS: Player[] = (
  [
    [
      "You",
      42,
      54,
      "blackHole",
      25,
      240,
      "1st = · duel",
      "Hyoid",
      "black hole · 25 M☉",
    ],
    [
      "Mira",
      62,
      46,
      "blackHole",
      20,
      200,
      "1st = · duel",
      "Stapes",
      "black hole · 20 M☉",
    ],
    [
      "Tomás",
      16,
      34,
      "planetary",
      8.5,
      150,
      "3rd",
      "Clavicle",
      "white dwarf in a planetary nebula · 8.5 M☉",
    ],
    [
      "Ioana",
      84,
      30,
      "whiteDwarf",
      7.5,
      110,
      "4th",
      "Femur",
      "white dwarf · 7.5 M☉ · fizzled",
    ],
    [
      "Dev",
      84,
      74,
      "whiteDwarf",
      2.5,
      100,
      "5th",
      "Femur",
      "white dwarf · 2.5 M☉",
    ],
    ["Sam", 16, 76, "whiteDwarf", 1, 90, "6th", "Skull", "white dwarf · 1 M☉"],
  ] as const
).map(([name, x, y, kind, mass, size, label, text, meta], i) => ({
  name,
  you: name === "You",
  x,
  y,
  kind,
  mass,
  size,
  label,
  text,
  meta,
  tone: kind === "blackHole" ? "lead" : "done",
  tilt: [-1.5, 1.5, -1, 1, -2, 1.5][i],
}));

export const DUEL: Player[] = (
  [
    [
      "You",
      33,
      56,
      "blackHole",
      25,
      280,
      "typing…",
      "Sino",
      true,
      "black hole · 25 M☉",
    ],
    [
      "Mira",
      67,
      56,
      "blackHole",
      20,
      240,
      "logged",
      "Europa",
      false,
      "black hole · 20 M☉",
    ],
    ["Tomás", 8, 88, "planetary", 8.5, 70, "watching", "", false, "3rd"],
    ["Ioana", 92, 88, "whiteDwarf", 7.5, 60, "watching", "", false, "4th"],
  ] as const
).map(([name, x, y, kind, mass, size, label, text, typing, meta], i) => ({
  name,
  you: name === "You",
  x,
  y,
  kind,
  mass,
  size,
  label,
  text,
  typing,
  meta,
  tone: typing ? "live" : name === "Mira" ? "lead" : "done",
  dim: label === "watching",
  tilt: [-1.5, 1.5, -1, 1][i],
}));
