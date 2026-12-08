import { describe, expect, it } from "vitest";
import { SHOOTING_AREA, shootingPath } from "./shooting-star";

describe("shootingPath", () => {
  it("starts inside the sky and always falls, at either extreme", () => {
    for (const n of [0, 0.5, 0.999]) {
      const { x, y, angle } = shootingPath(() => n);
      expect(x).toBeGreaterThanOrEqual(SHOOTING_AREA.left);
      expect(x).toBeLessThanOrEqual(SHOOTING_AREA.right);
      expect(y).toBeGreaterThanOrEqual(SHOOTING_AREA.top);
      expect(y).toBeLessThanOrEqual(SHOOTING_AREA.bottom);
      expect(Math.sin((angle * Math.PI) / 180)).toBeGreaterThan(0);
    }
  });

  it("heads inwards from the edges", () => {
    expect(shootingPath(() => 0).angle).toBeLessThan(90);
    expect(shootingPath(() => 0.999).angle).toBeGreaterThan(90);
  });
});
