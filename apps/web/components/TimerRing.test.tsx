// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TimerRing } from "./TimerRing";

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const label = () => screen.getByRole("timer").getAttribute("aria-label");

describe("TimerRing", () => {
  it("counts down and stops at zero", () => {
    render(<TimerRing secondsLeft={12} />);
    wait(2100);
    expect(label()).toBe("10 seconds left");
    wait(20_000);
    expect(label()).toBe("0 seconds left");
  });

  it("announces only at 10 and 5 seconds", () => {
    const { container } = render(<TimerRing secondsLeft={12} />);
    const live = container.querySelector("[aria-live]")!;
    wait(1100);
    expect(live.textContent).toBe("");
    wait(1000);
    expect(live.textContent).toBe("10 seconds left");
    wait(5000);
    expect(live.textContent).toBe("5 seconds left");
  });
});
