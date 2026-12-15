import type { BodyKind } from "@/components/multiplayer/CelestialBody";
import { TIERS } from "./tiers";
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
  /** What a bursting star collapses into, as one movement. */
  then?: { kind: BodyKind; mass: number; size: number };
  /** What the star does at this moment, on top of its slow breathing. */
  fx?: "critical" | "blow" | "hit" | "gulp" | "collapse" | "shed";
  /** How the note comes in: flipped over, or stamped down. */
  note?: "flip" | "stamp";
  /** A burst spreading from this star across the sky. */
  burst?: "wave" | "ripple";
  /** Tints the label in this rarity. */
  labelTier?: RoomTier;
  /** Out of the game: the star and the name, nothing else. */
  nameOnly?: boolean;
  /** One dot per turn taken this round, in the rarity of its answer; null for a missed turn. */
  dots?: (RoomTier | null)[];
};

/**
 * Places around the sky for a room of N, clockwise from the viewer at the bottom. The bottom
 * corners stay clear for the chat (left) and the card (right).
 */
const LAYOUT: Record<number, { x: number; y: number; tilt: number }[]> =
  (() => {
    const at = (x: number, y: number, tilt: number) => ({ x, y, tilt });
    const me = at(50, 74, -1.5);
    return {
      1: [me],
      2: [me, at(50, 23, 1)],
      3: [me, at(23, 30, -1), at(77, 30, 1.5)],
      4: [me, at(15, 29, -1), at(50, 22, 1), at(85, 29, 1.5)],
      5: [me, at(12, 29, 1), at(34, 23, -1), at(66, 23, 1), at(88, 29, 1.5)],
      6: [
        at(39, 74, -1.5),
        at(12, 28, 1),
        at(37, 23, -1),
        at(63, 23, 1),
        at(88, 28, 1.5),
        at(61, 74, -2),
      ],
    };
  })();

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
    const slot = slots[(i - mine + n) % n];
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
  { kind: "main", mass: 3, size: 220 },
  { kind: "redGiant", mass: 6, size: 150 },
  { kind: "supergiant", mass: 15, size: 170 },
  { kind: "blackHole", mass: 25, size: 170 },
];

/** What is left of a player who is out: they watch as a faint star. */
const FAINT = { kind: "whiteDwarf", mass: 1, size: 70 } as const;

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
          label: room.typing ? "typing…" : "thinking…",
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
            ? `${TIERS[last.tier].name} · ${last.points}`
            : "0 named",
        labelTier: away ? undefined : last?.tier,
        note: last ? "stamp" : undefined,
        text: last?.text ?? "not yet",
        tone: "done",
      };
    }

    if (phase === "reveal" && result) {
      return {
        ...base,
        label: `average ${result.average}`,
        note: "flip",
        fx: result.fate === "evolved" ? "critical" : undefined,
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
          size: 300,
          then: { kind: base.kind, mass: base.mass, size: base.size },
          fx: "blow",
          burst: "wave",
          label: "evolves",
          tone: "lead",
        };
      }
      if (result.fate === "damaged") {
        return {
          ...base,
          ...note,
          fx: "hit",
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
      const eats = p.id === room.eaterId;
      return {
        ...base,
        ...note,
        label: eats ? "feeds" : "holds",
        fx: eats ? "gulp" : undefined,
        burst: eats ? "ripple" : undefined,
        tone: "done",
      };
    }

    const won = room.winnerIds.includes(p.id);
    return {
      ...base,
      size: won ? 340 : base.size,
      fx: won ? (base.kind === "blackHole" ? "collapse" : "blow") : "shed",
      burst: won ? "ripple" : undefined,
      label: won ? "wins" : "survived",
      text: won ? "brightest" : "shining",
      tone: won ? "lead" : "done",
    };
  };

  let places = seatsFor(players, myId);
  if (phase === "merger" && room.winnerIds.length === 1) {
    const won = places.find((s) => s.player.id === room.winnerIds[0]);
    const centre = { x: 50, y: 50, tilt: -1 };
    if (won) {
      places = places.map((s) =>
        s === won
          ? { ...s, seat: { ...s.seat, ...centre } }
          : Math.abs(s.seat.x - 50) < 1
            ? {
                ...s,
                seat: { ...s.seat, x: won.seat.x, y: won.seat.y },
              }
            : s,
      );
    }
  }
  const seated = places.map((s) => ({ ...s, star: starOf(s.player) }));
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
