import { describe, expect, it } from "vitest";
import { formatLy, formatPoints } from "./format";

describe("formatLy", () => {
  it("formats below a billion in millions", () => {
    expect(formatLy(10)).toBe("200 million ly");
    expect(formatLy(45)).toBe("900 million ly");
  });

  it("formats from a billion up with one decimal", () => {
    expect(formatLy(65)).toBe("1.3 billion ly");
    expect(formatLy(205)).toBe("4.1 billion ly");
    expect(formatLy(700)).toBe("14.0 billion ly");
  });

  it("shows zero as 0 ly", () => {
    expect(formatLy(0)).toBe("0 ly");
  });
});

describe("formatPoints", () => {
  it("signs hits and leaves misses at 0", () => {
    expect(formatPoints(85)).toBe("+85");
    expect(formatPoints(0)).toBe("0");
  });
});
