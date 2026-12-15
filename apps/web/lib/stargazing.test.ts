import { describe, expect, it } from "vitest";
import type { RoomSnapshot } from "./room-protocol";
import { seatsFor, stargazingView } from "./stargazing";

const ids = ["ann", "bo", "cy", "di"];
const people = (n: number) =>
  ids.slice(0, n).map((id) => ({
    id,
    name: id,
    ready: true,
    online: true,
    lives: 3,
    stage: 0,
  }));

const room = (over: Partial<RoomSnapshot> = {}): RoomSnapshot => ({
  type: "state",
  phase: "round",
  players: people(3),
  turn: 0,
  answers: [],
  missed: {},
  results: {},
  eaterId: null,
  winnerIds: [],
  question: "Name a moon of Saturn",
  round: 0,
  typing: "",
  endsAt: 1,
  chat: [],
  now: 0,
  ...over,
});

describe("seatsFor", () => {
  it("puts the viewer at the bottom whoever they are", () => {
    for (const me of ["ann", "bo", "cy"]) {
      const mine = seatsFor(people(3), me).find((s) => s.player.id === me)!;
      expect(mine.seat).toMatchObject({ x: 50, y: 74, you: true });
    }
  });

  it("keeps the turn order clockwise for every viewer", () => {
    // Degrees clockwise from the bottom of the sky: left is 90, the top 180, right 270.
    const angle = (s: { x: number; y: number }) =>
      ((Math.atan2(50 - s.x, s.y - 50) * 180) / Math.PI + 360) % 360;
    for (const me of ["ann", "bo", "cy", "di"]) {
      const seated = seatsFor(people(4), me);
      const start = seated.findIndex((s) => s.player.id === me);
      const order = [0, 1, 2, 3].map((k) => seated[(start + k) % 4].seat);
      const turns = order.map(angle);
      expect(turns).toEqual([...turns].sort((a, b) => a - b));
    }
  });

  it("gives every player a different place", () => {
    for (let n = 1; n <= 6; n++) {
      const places = seatsFor(people(Math.min(n, 4)), "ann").map(
        (s) => `${s.seat.x},${s.seat.y}`,
      );
      expect(new Set(places).size).toBe(places.length);
    }
  });
});

describe("stargazingView", () => {
  const starOf = (snapshot: RoomSnapshot, id: string) =>
    stargazingView(snapshot, "ann", "K7Q2").seated.find(
      (s) => s.player.id === id,
    )!.star;

  it("shows what the current player is typing", () => {
    const view = stargazingView(room({ typing: "Tit" }), "bo", "K7Q2");
    expect(view.title).toEqual(["Name a moon", "of Saturn"]);
    expect(view.seated[0].star).toMatchObject({ typing: true, text: "Tit" });
  });

  it("names the tier of an answer, with its points, as soon as it is in", () => {
    const snapshot = room({
      turn: 1,
      answers: [{ playerId: "ann", text: "Titan", tier: "nebula", points: 65 }],
    });
    expect(starOf(snapshot, "ann")).toMatchObject({
      label: "Nebula · 65",
      labelTier: "nebula",
      dots: ["nebula"],
    });
  });

  it("gives a dot per turn at the reveal, hollow for a missed one", () => {
    const snapshot = room({
      phase: "reveal",
      answers: [{ playerId: "ann", text: "Titan", tier: "orbit", points: 10 }],
      missed: { ann: 1 },
      results: { ann: { average: 5, fate: "damaged" } },
    });
    expect(starOf(snapshot, "ann")).toMatchObject({
      label: "average 5",
      dots: ["orbit", null],
      tone: "hit",
    });
  });

  it("sends an eaten player into the black hole, then leaves a faint star", () => {
    const players = people(2);
    players[0].stage = 4;
    players[1].lives = 0;
    const eaten = room({
      phase: "supernova",
      players,
      eaterId: "ann",
      results: {
        ann: { average: 90, fate: "safe" },
        bo: { average: 10, fate: "eaten" },
      },
    });
    expect(starOf(eaten, "ann").kind).toBe("blackHole");
    expect(starOf(eaten, "bo").swallowedBy).toBe("ann");
    expect(stargazingView(eaten, "ann", "K7Q2").title).toEqual([
      "ann swallows",
      "bo",
    ]);
    expect(starOf(room({ players }), "bo")).toMatchObject({
      nameOnly: true,
      kind: "whiteDwarf",
    });
  });
});
