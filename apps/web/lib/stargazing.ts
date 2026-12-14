import type { BodyKind } from "@/components/multiplayer/CelestialBody";
import type { RoomPlayer, RoomSnapshot, RoomTier } from "./room-protocol";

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
  /** Lives left, shown as hearts. */
  lives?: number;
  /** Tints the label in this rarity. */
  labelTier?: RoomTier;
  /** Out of the game: the star and the name, nothing else. */
  nameOnly?: boolean;
  /** One dot per turn taken this round, in the rarity of its answer; null for a missed turn. */
  dots?: (RoomTier | null)[];
};

/** Places around the sky in clockwise order, starting with the viewer at the bottom. */
const SLOTS = [
  { x: 50, y: 58, tilt: -1.5 },
  { x: 35, y: 80, tilt: 1 },
  { x: 16, y: 50, tilt: 1 },
  { x: 31, y: 34, tilt: -1 },
  { x: 69, y: 34, tilt: 1.5 },
  { x: 84, y: 50, tilt: -2 },
];

/** Which slots a room of N uses, spread so a small room doesn't huddle in one corner. */
const LAYOUT: Record<number, number[]> = {
  1: [0],
  2: [0, 4],
  3: [0, 3, 4],
  4: [0, 2, 4, 5],
  5: [0, 1, 2, 4, 5],
  6: [0, 1, 2, 3, 4, 5],
};

export type SeatedPlayer = { player: RoomPlayer; seat: Seat };

/**
 * Everyone sees themselves at the bottom, and the others in the order the turns will go, clockwise
 * round the sky. The room's order is the same for all players; only the viewpoint differs.
 */
export function seatsFor(
  players: RoomPlayer[],
  myId: string | null,
): SeatedPlayer[] {
  const n = players.length;
  const slots = LAYOUT[Math.min(Math.max(n, 1), 6)];
  const mine = Math.max(
    0,
    players.findIndex((p) => p.id === myId),
  );
  return players.map((player, i) => {
    const slot = SLOTS[slots[(i - mine + n) % n]];
    return {
      player,
      seat: { name: player.name, you: player.id === myId, ...slot },
    };
  });
}

export type StargazingView = {
  overline: string;
  title: [string, string] | [string, string, string];
  sub?: string;
  seated: (SeatedPlayer & { star: StarState })[];
};

/** A star at each stage, from the cloud everyone starts as to the black hole. */
const STAGES: { kind: BodyKind; mass: number; size: number }[] = [
  { kind: "nebula", mass: 1, size: 150 },
  { kind: "main", mass: 3, size: 120 },
  { kind: "redGiant", mass: 6, size: 150 },
  { kind: "supergiant", mass: 15, size: 170 },
  { kind: "blackHole", mass: 25, size: 170 },
];

/** What is left of a player who is out: they watch as a faint star. */
const FAINT = { kind: "whiteDwarf", mass: 1, size: 70 } as const;

/** How each tier reads to a player: its name, and how rare that is. */
export const RARITY: Record<RoomTier, [string, string]> = {
  orbit: ["Orbit", "common"],
  solar: ["Solar", "fairly common"],
  interstellar: ["Interstellar", "uncommon"],
  nebula: ["Nebula", "rare"],
  galaxy: ["Galaxy", "very rare"],
  redshift: ["Redshift", "rarest"],
};

/** A question as a headline, its last two words in the accent. */
function accented(question: string): [string, string] {
  const words = question.split(" ");
  const cut = Math.max(1, words.length - 2);
  return [words.slice(0, cut).join(" "), words.slice(cut).join(" ")];
}

/** "Mira", "Mira and Bo", "Mira, Bo and Cy". */
function list(names: string[]): string {
  return names.length < 2
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** What the sky shows for one moment of the room, from this player's point of view. */
export function stargazingView(
  room: RoomSnapshot,
  myId: string | null,
  code: string,
): StargazingView {
  const { phase, players, answers, results } = room;
  const current = phase === "round" ? players[room.turn] : undefined;
  const hostId = players.find((p) => p.online)?.id;
  const nameOf = (id: string | null) => players.find((p) => p.id === id)?.name;
  const fated = (fate: string) =>
    players.filter((p) => results[p.id]?.fate === fate).map((p) => p.name);

  const starOf = (p: RoomPlayer): StarState => {
    const star = STAGES[p.stage] ?? STAGES[0];
    const away = !p.online;
    if (phase === "lobby") {
      return {
        ...STAGES[0],
        label: p.id === hostId ? "host" : "guest",
        text: away
          ? "away"
          : p.id === hostId || p.ready
            ? "ready"
            : "not ready",
        tone: p.ready || p.id === hostId ? "done" : "live",
        meta: "stellar nebula",
        dim: away,
      };
    }

    const result = results[p.id];
    const mine = answers.filter((a) => a.playerId === p.id);
    const last = mine.at(-1);
    const out = p.lives <= 0;
    // Someone who has just been eaten is still on their way in.
    if (out && !(phase === "supernova" && result)) {
      return { ...FAINT, label: "", nameOnly: true, dim: true };
    }
    // Every turn of the round so far, always under the player.
    const dots = [
      ...mine.map((a) => a.tier),
      ...Array<null>(room.missed[p.id] ?? 0).fill(null),
    ];
    const base = {
      ...star,
      lives: p.lives,
      dim: away,
      dots: phase === "merger" ? undefined : dots,
    };

    if (phase === "round") {
      if (p.id === current?.id) {
        return {
          ...base,
          label: "typing…",
          text: room.typing,
          typing: true,
          tone: "live",
        };
      }
      return {
        ...base,
        label: away
          ? "away"
          : last
            ? `${RARITY[last.tier][1]} · ${last.points}`
            : "0 named",
        labelTier: away ? undefined : last?.tier,
        text: last?.text ?? "not yet",
        tone: "done",
      };
    }

    if (phase === "reveal" && result) {
      return {
        ...base,
        label: `average ${result.average}`,
        text: last?.text ?? "nothing",
        tone:
          result.fate === "evolved"
            ? "lead"
            : result.fate === "safe"
              ? "done"
              : "hit",
        inBlast: result.fate === "damaged" || result.fate === "eaten",
      };
    }

    if (phase === "supernova" && result) {
      const note = { text: last?.text ?? "nothing" };
      if (result.fate === "evolved") {
        return {
          ...base,
          ...note,
          kind: "supernova",
          size: 230,
          label: "evolves",
          tone: "lead",
        };
      }
      if (result.fate === "damaged") {
        return {
          ...base,
          ...note,
          kind: "scorched",
          size: Math.min(star.size, 120),
          label: "−1 life",
          tone: "hit",
        };
      }
      if (result.fate === "eaten") {
        return {
          ...base,
          ...note,
          label: "eaten",
          tone: "hit",
          swallowedBy: nameOf(room.eaterId),
        };
      }
      return { ...base, ...note, label: "holds", tone: "done" };
    }

    const won = room.winnerIds.includes(p.id);
    return {
      ...base,
      label: won ? "wins" : "survived",
      text: won ? "brightest" : "shining",
      tone: won ? "lead" : "done",
    };
  };

  const seated = seatsFor(players, myId).map((s) => ({
    ...s,
    star: starOf(s.player),
  }));
  const here = `Stargazing ${code}`;
  const view = (
    overline: string,
    title: StargazingView["title"],
    sub?: string,
  ) => ({ overline: `${here} — ${overline}`, title, sub, seated });

  if (phase === "lobby") {
    const count = players.filter((p) => p.online).length;
    return view(`${count} here`, ["Every star begins as", "a cloud"]);
  }
  const round = `round ${room.round + 1}`;
  if (phase === "round") {
    return view(
      `${answers.length} named`,
      accented(room.question ?? ""),
      `${round} · no repeats`,
    );
  }
  if (phase === "reveal") {
    return view(
      `${round} over`,
      ["The", "rarest", "shine"],
      "the best average evolves, the worst takes the hit",
    );
  }
  if (phase === "supernova") {
    const evolved = fated("evolved");
    const eaten = fated("eaten");
    const damaged = fated("damaged");
    const title: StargazingView["title"] = eaten.length
      ? [`${nameOf(room.eaterId)} swallows`, list(eaten)]
      : evolved.length
        ? ["", list(evolved), evolved.length > 1 ? "evolve" : "evolves"]
        : damaged.length
          ? [
              "",
              list(damaged),
              damaged.length > 1 ? "take the hit" : "takes the hit",
            ]
          : ["A", "dead heat"];
    return view(
      `${round} over`,
      title,
      damaged.length && (evolved.length || eaten.length)
        ? `${list(damaged)} ${damaged.length > 1 ? "lose" : "loses"} a life`
        : undefined,
    );
  }
  const winners = players
    .filter((p) => room.winnerIds.includes(p.id))
    .map((p) => p.name);
  return view(
    "the night is over",
    winners.length
      ? [
          "",
          list(winners),
          winners.length > 1 ? "share the sky" : "owns the sky",
        ]
      : ["The sky", "settles"],
  );
}
