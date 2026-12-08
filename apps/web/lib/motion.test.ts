import { describe, expect, it } from "vitest";
import { eyepieceRadius } from "./motion";

describe("eyepieceRadius", () => {
  it("follows how far the camera has zoomed when the lens starts", () => {
    expect(eyepieceRadius(0, 3000)).toBe(9);
    expect(eyepieceRadius(1100, 3000)).toBeCloseTo(21.4, 0);
    expect(eyepieceRadius(1900, 3000)).toBeCloseTo(59.6, 0);
    expect(eyepieceRadius(3000, 3000)).toBe(72);
  });
});
