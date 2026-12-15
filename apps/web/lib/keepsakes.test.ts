import { describe, expect, it } from "vitest";
import {
  nearlyThere,
  percent,
  recordFrom,
  SHELVES,
  shelvesFor,
  toShelfItem,
  type Keepsake,
} from "./keepsakes";
import { KEEPSAKES } from "./keepsakes.fixture";

const steps: Keepsake = SHELVES[0].keepsakes[0];

describe("keepsakes", () => {
  it("gives every keepsake a unique id", () => {
    const ids = SHELVES.flatMap((s) => s.keepsakes.map((k) => k.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("only records keepsakes that exist", () => {
    const ids = new Set(SHELVES.flatMap((s) => s.keepsakes.map((k) => k.id)));
    for (const id of Object.keys(KEEPSAKES)) expect(ids).toContain(id);
  });

  it("rounds and clamps progress", () => {
    expect(percent(6, 7)).toBe(86);
    expect(percent(9.8, 10)).toBe(98);
    expect(percent(30, 20)).toBe(100);
    expect(percent(1, 0)).toBe(0);
  });

  it("shows a missing record as not yet kept", () => {
    const item = toShelfItem(SHELVES[2].keepsakes[3]);
    expect(item).toMatchObject({
      kept: false,
      kicker: "Not yet kept",
      line: "Still out there somewhere.",
    });
    expect(item.progress).toBeUndefined();
  });

  it("names the survey a keepsake was kept on, or the game", () => {
    const k = SHELVES[1].keepsakes[0];
    expect(
      toShelfItem(k, { kept: { survey: 12, date: "25 Jul" } }).kicker,
    ).toBe("Kept · Survey No. 12 · 25 Jul");
    expect(toShelfItem(k, { kept: { date: "12 Nov" } }).kicker).toBe(
      "Kept · Game · 12 Nov",
    );
  });

  it("shows the step reached and the next one", () => {
    const item = toShelfItem(steps, {
      kept: { date: "7 Nov", survey: 118 },
      step: 1,
    });
    expect(item).toMatchObject({ kind: "refractor", name: "Refractor" });
    expect(item.next).toMatch(/30 nights/);
    expect(item.steps!.map((s) => [s.reached, s.current])).toEqual([
      [true, false],
      [true, true],
      [false, false],
    ]);
  });

  it("starts an unkept stepped keepsake at its first step", () => {
    const item = toShelfItem(steps);
    expect(item.kind).toBe("spyglass");
    expect(item.next).toBeUndefined();
    expect(item.steps!.every((s) => !s.reached)).toBe(true);
  });

  it("puts the three closest unkept keepsakes nearly there, closest first", () => {
    const near = nearlyThere(shelvesFor(KEEPSAKES));
    expect(near.map((i) => i.id)).toEqual([
      "ring-galaxy",
      "end-black-hole",
      "no-miss",
    ]);
  });

  it("counts what was kept on each shelf", () => {
    expect(shelvesFor(KEEPSAKES).map((s) => s.keptCount)).toEqual([
      5, 4, 2, 2, 0, 1,
    ]);
  });

  it("turns what the API says was kept into a record", () => {
    const record = recordFrom([
      {
        keepsake_id: "shared",
        step: 0,
        kept_at: "2026-11-30T21:04:00Z",
        survey: 141,
        is_new: true,
      },
      {
        keepsake_id: "strip-three",
        step: 0,
        kept_at: "2026-11-26T10:00:00Z",
        survey: null,
        is_new: false,
      },
    ]);
    expect(record.shared.kept).toEqual({
      date: "30 Nov",
      survey: 141,
      isNew: true,
    });
    expect(record["strip-three"].kept?.survey).toBeUndefined();
  });

  it("shows an empty shelf for a new account", () => {
    const shelves = shelvesFor(recordFrom([]));
    expect(shelves.every((s) => s.keptCount === 0)).toBe(true);
    expect(nearlyThere(shelves)).toEqual([]);
  });

  it("hides the dev shelf from players who haven't kept anything on it", () => {
    expect(shelvesFor({}).map((s) => s.id)).not.toContain("dev");
    const dev = shelvesFor({ "dev-key": { kept: { date: "10 Dec" } } }).find(
      (s) => s.id === "dev",
    );
    expect(dev?.items[0]).toMatchObject({
      name: "Observatory key",
      kept: true,
    });
  });
});
