import { describe, expect, it } from "vitest";
import {
  BLACK_HOLE,
  initialState,
  LIVES,
  next,
  PHASE_MS,
  roundMs,
  submitError,
  TURN_MS,
  type RoomState,
  type Tier,
} from "./phases";

const questions = [1, 2, 3].map((n) => ({ promptId: n, text: `Q${n}`, answers: 50 }));
const ROUND = roundMs(50);
let answerId = 0;

/** A lobby of these players, everyone but the host ready. */
function lobby(...ids: string[]): RoomState {
  let s = initialState();
  for (const id of ids) s = next(s, { type: "join", player: { id, name: id } }, 0);
  for (const id of ids.slice(1)) s = next(s, { type: "ready", playerId: id, ready: true }, 0);
  return s;
}

const start = (s: RoomState, first = 0) =>
  next(s, { type: "start", playerId: "a", first, questions }, 0);

const player = (s: RoomState, id: string) => s.players.find((p) => p.id === id)!;

function answer(s: RoomState, points: number, now: number, tier: Tier = "solar") {
  const playerId = s.players[s.turn].id;
  answerId++;
  return next(
    s,
    { type: "submit", playerId, text: `answer ${answerId}`, answerId, tier, points },
    now,
  );
}

/** One last lap with these points per player, in turn order, ending the round. */
function lap(s: RoomState, points: Record<string, number>) {
  const late = s.roundEndsAt!;
  while (s.phase === "round") s = answer(s, points[s.players[s.turn].id], late);
  return s;
}

/** Through the reveal and the strike, to the next round or the end. */
function finish(s: RoomState) {
  s = next(s, { type: "timeout" }, s.endsAt!);
  return next(s, { type: "timeout" }, s.endsAt!);
}

describe("the lobby", () => {
  it("starts only for the host, once everyone else is ready", () => {
    let s = lobby("a", "b");
    s = next(s, { type: "ready", playerId: "b", ready: false }, 0);
    expect(start(s).phase).toBe("lobby");
    s = next(s, { type: "ready", playerId: "b", ready: true }, 0);
    expect(next(s, { type: "start", playerId: "b", first: 0, questions }, 0).phase).toBe("lobby");
    expect(start(s)).toMatchObject({ phase: "round", turn: 0, endsAt: TURN_MS, roundEndsAt: ROUND });
  });

  it("says who comes and goes, and passes the host on while they are away", () => {
    let s = lobby("a", "b");
    s = next(s, { type: "leave", playerId: "a" }, 0);
    expect(s.chat.at(-1)).toMatchObject({ from: null, name: "a", text: "left the sky" });
    expect(next(s, { type: "start", playerId: "b", first: 0, questions }, 0).phase).toBe("lobby");
    s = next(s, { type: "join", player: { id: "a", name: "a" } }, 0);
    expect(s.players.map((p) => p.id)).toEqual(["a", "b"]);
    expect(s.chat.at(-1)?.text).toBe("is back");
  });

  it("keeps what players say", () => {
    const s = next(lobby("a"), { type: "chat", playerId: "a", name: "a", text: " hi " }, 0);
    expect(s.chat.at(-1)).toMatchObject({ from: "a", text: "hi" });
  });
});

describe("a round", () => {
  it("gives longer to questions with more to name", () => {
    expect([roundMs(12), roundMs(50), roundMs(400)]).toEqual([45_000, 60_000, 90_000]);
  });

  it("passes the turn on a timeout and counts the miss", () => {
    const s = next(start(lobby("a", "b")), { type: "timeout" }, TURN_MS);
    expect(s).toMatchObject({ phase: "round", turn: 1, missed: { a: 1 } });
  });

  it("refuses a repeat, whoever said it", () => {
    let s = start(lobby("a", "b"));
    s = next(s, { type: "submit", playerId: "a", text: "Titan", answerId: 7, tier: "orbit", points: 10 }, 1);
    expect(submitError(s, "b", " titan ")).toBe("taken");
    expect(submitError(s, "b", "Saturn VI", 7)).toBe("taken");
  });

  it("finishes the lap once time is up, so turns are equal", () => {
    let s = start(lobby("a", "b", "c"));
    s = answer(s, 10, 1);
    s = answer(s, 10, ROUND + 1);
    expect(s.phase).toBe("round");
    s = answer(s, 10, ROUND + 2);
    expect(s.phase).toBe("reveal");
    expect(s.endsAt).toBe(ROUND + 2 + PHASE_MS.reveal!);
  });
});

describe("the reveal", () => {
  it("evolves the best average and takes a life from the worst", () => {
    let s = lap(start(lobby("a", "b", "c")), { a: 100, b: 45, c: 10 });
    expect(s.results).toEqual({
      a: { average: 100, fate: "evolved" },
      b: { average: 45, fate: "safe" },
      c: { average: 10, fate: "damaged" },
    });
    s = next(s, { type: "timeout" }, s.endsAt!);
    expect(player(s, "a").stage).toBe(1);
    expect(player(s, "c").lives).toBe(LIVES - 1);
    s = next(s, { type: "timeout" }, s.endsAt!);
    // The next question, opened by the next seat.
    expect(s).toMatchObject({ phase: "round", round: 1, turn: 1, answers: [] });
  });

  it("changes nothing on a dead heat", () => {
    const s = lap(start(lobby("a", "b")), { a: 45, b: 45 });
    expect(Object.values(s.results).map((r) => r.fate)).toEqual(["safe", "safe"]);
  });

  it("knocks a player out with no lives left, before any black hole", () => {
    let s = start(lobby("a", "b", "c"));
    s = { ...s, players: s.players.map((p) => (p.id === "c" ? { ...p, lives: 1 } : p)) };
    s = finish(lap(s, { a: 100, b: 45, c: 10 }));
    expect(player(s, "c").lives).toBe(0);
    expect(s.phase).toBe("round");
    expect(player(finish(lap(s, { a: 45, b: 100, c: 0 })), "c").stage).toBe(0);
  });

  it("lets a black hole eat the worst, whatever lives they had", () => {
    let s = start(lobby("a", "b", "c"));
    s = { ...s, players: s.players.map((p) => (p.id === "a" ? { ...p, stage: BLACK_HOLE } : p)) };
    s = lap(s, { a: 45, b: 100, c: 10 });
    expect(s.results.c.fate).toBe("eaten");
    expect(s.eaterId).toBe("a");
    expect(player(finish(s), "c").lives).toBe(0);
  });

  it("only takes a life from a black hole that does worst", () => {
    let s = start(lobby("a", "b"));
    s = { ...s, players: s.players.map((p) => (p.id === "a" ? { ...p, stage: BLACK_HOLE } : p)) };
    expect(lap(s, { a: 10, b: 100 }).results.a.fate).toBe("damaged");
  });

  it("returns to the lobby after the winner screen, remembering what was asked", () => {
    let s = start(lobby("a", "b"));
    s = { ...s, players: s.players.map((p) => (p.id === "b" ? { ...p, lives: 1 } : p)) };
    s = finish(lap(s, { a: 100, b: 10 }));
    s = next(s, { type: "timeout" }, s.endsAt!);
    expect(s).toMatchObject({ phase: "lobby", asked: [1], endsAt: null });
    expect(s.chat.at(-1)).toMatchObject({ name: "a", text: "won the last game" });
  });

  it("ends with one star left, and the host can gather everyone again", () => {
    let s = start(lobby("a", "b"));
    s = { ...s, players: s.players.map((p) => (p.id === "b" ? { ...p, lives: 1 } : p)) };
    s = finish(lap(s, { a: 100, b: 10 }));
    expect(s).toMatchObject({ phase: "merger", winnerIds: ["a"] });
    expect(next(s, { type: "restart", playerId: "b" }, 0)).toBe(s);
    const again = next(s, { type: "restart", playerId: "a" }, 0);
    expect(again.phase).toBe("lobby");
    expect(again.players).toMatchObject([
      { id: "a", lives: LIVES, stage: 0, ready: false },
      { id: "b", lives: LIVES, stage: 0, ready: false },
    ]);
  });
});
