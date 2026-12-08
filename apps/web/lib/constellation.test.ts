import { describe, expect, it } from "vitest";
import { passwordStars, textStars } from "./constellation";

describe("textStars", () => {
  it("redraws the same shape for the same name", () => {
    expect(textStars("name", "Mira")).toEqual(textStars("name", "Mira"));
  });

  it("lights no star for a space", () => {
    expect(textStars("name", "Mi ra")).toHaveLength(4);
  });
});

describe("passwordStars", () => {
  it("depends on the length alone", () => {
    expect(passwordStars("orbit-77".length)).toEqual(
      passwordStars("zzzzzzzz".length),
    );
  });
});
