import { describe, expect, it } from "vitest";
import type { RoomSnapshot } from "./room-protocol";
import { seatsFor, stargazingView } from "./stargazing";

const ids = ["ann", "bo", "cy", "di"];
const people = (n: number) => ids.slice(0, n).map((id) => ({ id, name: id }));

const room = (over: Partial<RoomSnapshot> = {}): RoomSnapshot => ({
  type: "state",
  phase: "round",
  players: people(3),
  turn: 0,
  answers: [],
  question: "Name a moon of Saturn",
  round: 0,
  rounds: 6,
  typing: "",
  loserId: null,
  endsAt: 1,
  now: 0,
  ...over,
});

describe("seatsFor", () => {
  it("puts the viewer at the bottom whoever they are", () => {
    for (const me of ["ann", "bo", "cy"]) {
      const mine = seatsFor(people(3), me).find((s) => s.player.id === me)!;
      expect(mine.seat).toMatchObject({ x: 50, y: 58, you: true });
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
  it("shows the live text only on the star whose turn it is", () => {
    const view = stargazingView(room({ typing: "Fem" }), "bo", "K7Q2");
    const star = (id: string) =>
      view.seated.find((s) => s.player.id === id)!.star;
    expect(star("ann")).toMatchObject({
      label: "typing…",
      text: "Fem",
      typing: true,
    });
    expect(star("bo").typing).toBeUndefined();
  });

  it("shows each player's latest answer", () => {
    const answers = [
      { playerId: "ann", text: "Femur", answerId: 5 },
      { playerId: "bo", text: "Skull", answerId: 5 },
      { playerId: "ann", text: "Tibia", answerId: 5 },
    ];
    const view = stargazingView(room({ turn: 2, answers }), "ann", "K7Q2");
    const star = (id: string) =>
      view.seated.find((s) => s.player.id === id)!.star;
    expect(star("ann")).toMatchObject({ text: "Tibia", meta: "2 named" });
    expect(star("cy").label).toBe("typing…");
  });

  it("marks the player who ran out of time", () => {
    const view = stargazingView(
      room({ phase: "reveal", loserId: "cy" }),
      "ann",
      "K7Q2",
    );
    expect(view.title).toEqual(["", "cy", "ran out of time"]);
    expect(view.seated.find((s) => s.player.id === "cy")!.star).toMatchObject({
      kind: "nebula",
      tone: "hit",
      inBlast: true,
    });
  });
});
