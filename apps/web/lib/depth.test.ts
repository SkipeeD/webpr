import { describe, expect, it } from "vitest";
import { place } from "./depth";
import { TIERS } from "./tiers";

describe("place", () => {
  it("zooms further the rarer the answer", () => {
    const zooms = Object.values(TIERS).map((t) => place(t.points).scale);
    expect(zooms).toEqual([...zooms].sort((a, b) => a - b));
    expect(zooms[0]).toBeGreaterThan(1.1);
    expect(zooms.at(-1)).toBeGreaterThan(4);
  });

  it("does not move on a miss", () => {
    expect(place(0).scale).toBe(1);
  });

  it("hides what is far ahead or already passed", () => {
    expect(place(-400).opacity).toBe(0);
    expect(place(0).opacity).toBe(1);
    expect(place(200).opacity).toBe(0);
  });
});
