import type { BodyKind } from "@/components/multiplayer/CelestialBody";
import type { RoomPlayer, RoomSnapshot } from "./room-protocol";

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

const CLOUD = { kind: "nebula", mass: 1, size: 150 } as const;

/** A question as a headline, its last two words in the accent. */
function accented(question: string): [string, string] {
  const words = question.split(" ");
  const cut = Math.max(1, words.length - 2);
  return [words.slice(0, cut).join(" "), words.slice(cut).join(" ")];
}

/** What the sky shows for one moment of the room, from this player's point of view. */
export function stargazingView(
  room: RoomSnapshot,
  myId: string | null,
  code: string,
): StargazingView {
  const { phase, players, answers, loserId } = room;
  const current = phase === "round" ? players[room.turn] : undefined;
  const named = (id: string) => answers.filter((a) => a.playerId === id);

  const starOf = (p: RoomPlayer): StarState => {
    const mine = named(p.id);
    const last = mine.at(-1)?.text;
    if (phase === "lobby")
      return { ...CLOUD, label: "joined", text: "ready", tone: "done" };
    if (phase === "round") {
      if (p.id === current?.id) {
        return {
          ...CLOUD,
          label: "typing…",
          text: room.typing,
          typing: true,
          tone: "live",
        };
      }
      return {
        ...CLOUD,
        label: mine.length ? "logged" : "waiting",
        text: last ?? "not yet",
        meta: `${mine.length} named`,
        tone: "done",
        dim: mine.length === 0,
      };
    }
    if (p.id === loserId) {
      // Marked, not yet struck: the stripped star is for after the supernova hits.
      return {
        ...CLOUD,
        label: "out of time",
        text: last ?? "no answer",
        meta: "in the blast line",
        tone: "hit",
        inBlast: true,
      };
    }
    return {
      ...CLOUD,
      label: mine.length ? "logged" : "no turn",
      text: last ?? "no answer",
      meta: `${mine.length} named`,
      tone: "done",
    };
  };

  const seated = seatsFor(players, myId).map((s) => ({
    ...s,
    star: starOf(s.player),
  }));
  const loser = players.find((p) => p.id === loserId)?.name;
  const here = `Stargazing ${code}`;

  if (phase === "lobby") {
    return {
      overline: `${here} — ${players.length} here`,
      title: ["Every star begins as", "a cloud"],
      seated,
    };
  }
  if (phase === "round") {
    return {
      overline: `${here} — ${answers.length} named`,
      title: accented(room.question ?? ""),
      sub: `round ${room.round + 1} of ${room.rounds} · no repeats`,
      seated,
    };
  }
  return {
    overline: `${here} — round over`,
    title:
      phase === "merger"
        ? ["", "The sky", "settles"]
        : ["", loser ?? "Someone", "ran out of time"],
    sub: `${answers.length} named`,
    seated,
  };
}
