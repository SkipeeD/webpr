import { describe, expect, it } from "vitest";
import { PLANETS } from "./planets";

describe("planets", () => {
  it("lists all eight, nearest the Sun first", () => {
    const au = PLANETS.map((p) => parseFloat(p.distance));
    expect(PLANETS).toHaveLength(8);
    expect(au).toEqual([...au].sort((a, b) => a - b));
  });

  it("has five different facts for each", () => {
    for (const p of PLANETS) expect(new Set(p.facts).size).toBe(5);
  });
});
