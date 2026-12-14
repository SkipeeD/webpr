import { describe, expect, it } from "vitest";
import {
  initialState,
  next,
  normalise,
  submitError,
  TURN_MS,
  type RoomEvent,
  type RoomState,
} from "./phases";

const questions = [
  { promptId: 1, text: "Name a moon of Saturn" },
  { promptId: 2, text: "Name a sea" },
];
/** Each spelling is its own answer unless a test says otherwise. */
const ids = new Map<string, number>();
const answer = (playerId: string, text: string): RoomEvent => {
  const key = normalise(text);
  if (!ids.has(key)) ids.set(key, ids.size + 1);
  return { type: "submit", playerId, text, answerId: ids.get(key)! };
};

const run = (state: RoomState, now: number, ...events: RoomEvent[]) =>
  events.reduce((s, e) => next(s, e, now), state);

const lobby = (names: string[]) =>
  run(
    initialState(),
    0,
    ...names.map((n): RoomEvent => ({ type: "join", player: { id: n, name: n } })),
  );

const started = (names = ["a", "b", "c"]) => next(lobby(names), { type: "start", first: 0, questions }, 1000);

describe("normalise", () => {
  it("treats case, accents and spacing as the same answer", () => {
    expect(normalise("  Fémur ")).toBe("femur");
    expect(normalise("FEMUR")).toBe("femur");
    expect(normalise("hyoid   bone")).toBe("hyoid bone");
  });
});

describe("lobby", () => {
  it("needs two players to start", () => {
    const one = lobby(["a"]);
    expect(next(one, { type: "start", first: 0, questions }, 0)).toBe(one);
  });

  it("ignores a repeated join and a seventh player", () => {
    const s = lobby(["a", "b", "c", "d", "e", "f"]);
    expect(next(s, { type: "join", player: { id: "a", name: "a" } }, 0)).toBe(s);
    expect(next(s, { type: "join", player: { id: "g", name: "g" } }, 0)).toBe(s);
  });

  it("does not take joins once the round has started", () => {
    const s = started();
    expect(next(s, { type: "join", player: { id: "z", name: "z" } }, 2000)).toBe(s);
  });
});

describe("round", () => {
  it("starts with the first seat and a turn clock", () => {
    const s = started();
    expect(s).toMatchObject({ phase: "round", turn: 0, endsAt: 1000 + TURN_MS });
  });

  it("can start at any seat and then goes clockwise, wrapping round", () => {
    const s = next(lobby(["a", "b", "c"]), { type: "start", first: 2, questions }, 0);
    expect(s.turn).toBe(2);
    const after = next(s, answer("c", "one"), 1);
    expect(after.turn).toBe(0);
    expect(next(lobby(["a", "b"]), { type: "start", first: 99, questions }, 0).turn).toBe(1);
  });

  it("only the player whose turn it is can type or submit", () => {
    const s = started();
    expect(next(s, { type: "typing", playerId: "b", text: "x" }, 1500)).toBe(s);
    expect(next(s, answer("b", "x"), 1500)).toBe(s);
    expect(next(s, { type: "typing", playerId: "a", text: "fem" }, 1500).typing).toBe("fem");
  });

  it("submitting passes the turn clockwise and resets the clock", () => {
    const s = next(started(), answer("a", "Femur"), 5000);
    expect(s).toMatchObject({ turn: 1, typing: "", endsAt: 5000 + TURN_MS });
    expect(s.answers).toMatchObject([{ playerId: "a", text: "Femur" }]);
  });

  it("rejects an answer someone already gave, and the turn stays", () => {
    const s = next(started(), answer("a", "Femur"), 2000);
    expect(submitError(s, "b", " fémur ")).toBe("taken");
    expect(next(s, answer("b", "FEMUR"), 3000)).toBe(s);
  });

  it("rejects an empty answer", () => {
    expect(submitError(started(), "a", "   ")).toBe("empty");
  });

  it("an early timeout is ignored", () => {
    const s = started();
    expect(next(s, { type: "timeout" }, 2000)).toBe(s);
  });

  it("after the last seat a new lap starts at the first seat", () => {
    const s = run(
      started(),
      5000,
      answer("a", "one"),
      answer("b", "two"),
      answer("c", "three"),
    );
    expect(s).toMatchObject({ phase: "round", turn: 0, endsAt: 5000 + TURN_MS });
  });

  it("answers from earlier laps stay taken", () => {
    const s = run(
      started(["a", "b"]),
      5000,
      answer("a", "one"),
      answer("b", "two"),
    );
    expect(submitError(s, "a", "One")).toBe("taken");
  });

  it("the first player who times out ends the round and is the loser", () => {
    const s = run(
      started(),
      5000,
      answer("a", "one"),
      answer("b", "two"),
    );
    const over = next(s, { type: "timeout" }, s.endsAt!);
    expect(over).toMatchObject({ phase: "reveal", loserId: "c" });
    expect(over.answers).toHaveLength(2);
  });
});

describe("after the round", () => {
  const finish = (from: RoomState) => {
    let s = from;
    const seen = [s.phase];
    while (s.endsAt !== null) {
      s = next(s, { type: "timeout" }, s.endsAt);
      seen.push(s.phase);
    }
    return { s, seen };
  };

  it("plays every question, then stops at the merger", () => {
    const { s, seen } = finish(started(["a", "b"]));
    const interlude = ["reveal", "supernova", "remnants"];
    expect(seen).toEqual(["round", ...interlude, "round", ...interlude, "merger"]);
    expect(s.round).toBe(1);
  });

  it("starts the next round clean, with the player who ran out", () => {
    let s = run(started(["a", "b"]), 2000, answer("a", "one"));
    do s = next(s, { type: "timeout" }, s.endsAt!);
    while (s.phase !== "round");
    expect(s).toMatchObject({ round: 1, turn: 1, answers: [], loserId: null });
  });

  it("two spellings of one answer count once", () => {
    const s = next(started(), answer("a", "Einstein"), 2000);
    expect(submitError(s, "b", "Albert Einstein", ids.get("einstein"))).toBe("taken");
  });
});

describe("restart", () => {
  it("only works from the final sky, and keeps the players", () => {
    const round = started();
    expect(next(round, { type: "restart" }, 2000)).toBe(round);
    let s = next(round, { type: "timeout" }, 1000 + TURN_MS);
    while (s.endsAt !== null) s = next(s, { type: "timeout" }, s.endsAt);
    const again = next(s, { type: "restart" }, 99_000);
    expect(again.phase).toBe("lobby");
    expect(again.players.map((p) => p.id)).toEqual(["a", "b", "c"]);
    expect(again).toMatchObject({ answers: [], loserId: null });
  });
});
