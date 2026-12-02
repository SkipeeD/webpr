import { describe, expect, it } from "vitest";
import { canShow, place } from "./depth";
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

describe("canShow", () => {
  it("keeps everything that can be seen on the way to a depth", () => {
    for (let depth = 0; depth <= 700; depth += 5)
      for (let z = -90; z <= 850; z += 7)
        for (let travelled = 0; travelled <= 200; travelled += 10)
          if (place(depth - travelled - z).opacity > 0)
            expect(canShow(z, depth)).toBe(true);
  });

  it("drops what is long passed or far ahead", () => {
    expect(canShow(0, 600)).toBe(false);
    expect(canShow(700, 100)).toBe(false);
  });
});
