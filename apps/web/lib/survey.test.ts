import { describe, expect, it } from "vitest";
import { untilNextSurvey } from "./survey";

describe("untilNextSurvey", () => {
  it("counts down to midnight in Romania, winter and summer", () => {
    expect(untilNextSurvey(new Date("2026-12-14T21:00:00Z"))).toBe("01:00:00");
    expect(untilNextSurvey(new Date("2026-12-14T22:00:00Z"))).toBe("24:00:00");
    expect(untilNextSurvey(new Date("2027-07-01T20:59:50Z"))).toBe("00:00:10");
  });

  it("allows for the night the clocks go forward", () => {
    // 00:00 on 28 March 2027 in Romania; that day lasts 23 hours.
    expect(untilNextSurvey(new Date("2027-03-27T22:00:00Z"))).toBe("23:00:00");
  });
});
