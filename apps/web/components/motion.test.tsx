// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ObservatoryRoom } from "@/app/(game)/observatory/[code]/ObservatoryRoom";
import { PlayerStar } from "@/components/multiplayer/PlayerStar";
import { RevealView } from "@/components/survey/RevealView";
import { SurveyRun } from "@/components/survey/SurveyRun";
import { RESULTS } from "@/lib/sample";

let reducedMotion = false;

beforeEach(() => {
  reducedMotion = false;
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reducedMotion && query.includes("reduce"),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  window.scrollTo = () => {};
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const press = (init: KeyboardEventInit = {}) =>
  fireEvent.keyDown(window, { key: "Enter", ...init });

describe("ObservatoryRoom skip key", () => {
  it("ignores a held key", () => {
    render(<ObservatoryRoom code="K7Q2" />);
    fireEvent.click(screen.getByRole("button", { name: /begin observing/i }));
    fireEvent.click(screen.getByRole("button", { name: /log it/i }));
    const heading = screen.getByRole("heading").textContent;
    press({ repeat: true });
    expect(screen.getByRole("heading").textContent).toBe(heading);
  });
});

describe("ObservatoryRoom phases", () => {
  it("replaces the headline instead of stacking them", () => {
    render(<ObservatoryRoom code="K7Q2" />);
    fireEvent.click(screen.getByRole("button", { name: /begin observing/i }));
    fireEvent.click(screen.getByRole("button", { name: /log it/i }));
    expect(screen.getAllByRole("heading")).toHaveLength(1);
  });
});

describe("PlayerStar", () => {
  const seat = { name: "Sam", x: 10, y: 10, tilt: 0 };
  const star = {
    kind: "redGiant" as const,
    mass: 3,
    size: 150,
    typing: true,
    label: "writing",
  };

  it("keeps the same note while the player types", () => {
    const { rerender } = render(
      <PlayerStar seat={seat} star={{ ...star, text: "Sk" }} />,
    );
    const note = screen.getByText("Sk");
    rerender(<PlayerStar seat={seat} star={{ ...star, text: "Sku" }} />);
    expect(screen.getByText("Sku")).toBe(note);
  });

  it("keeps the old life stage on screen until it has faded out", () => {
    const { container, rerender } = render(
      <PlayerStar seat={seat} star={star} />,
    );
    rerender(<PlayerStar seat={seat} star={{ ...star, kind: "supergiant" }} />);
    const leaving = container.querySelector(".body-out");
    expect(leaving).not.toBeNull();
    fireEvent.animationEnd(leaving!);
    expect(container.querySelector(".body-out")).toBeNull();
  });
});

describe("RevealView", () => {
  const view = (onNext: () => void) => (
    <RevealView target={4} result={RESULTS[3]} total={205} onNext={onNext} />
  );

  it("skips the reveal on the first key and moves on with the second", () => {
    const onNext = vi.fn();
    render(view(onNext));
    press();
    expect(onNext).not.toHaveBeenCalled();
    press();
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it("moves on with the first key once the reveal has played", () => {
    vi.useFakeTimers();
    const onNext = vi.fn();
    render(view(onNext));
    act(() => void vi.advanceTimersByTime(1200));
    press();
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it("shows final points at once under reduced motion", () => {
    reducedMotion = true;
    const onNext = vi.fn();
    const { container } = render(view(onNext));
    expect(container.querySelector("[data-count]")?.textContent).toBe("+85");
    press();
    expect(onNext).toHaveBeenCalledTimes(1);
  });
});

describe("SurveyRun looking view", () => {
  it("can be skipped with a key", () => {
    vi.useFakeTimers();
    render(<SurveyRun />);
    fireEvent.click(screen.getByRole("button", { name: /look/i }));
    act(() => void vi.advanceTimersByTime(550));
    expect(screen.getByText("looking through…")).toBeDefined();
    press();
    expect(screen.queryByText("looking through…")).toBeNull();
  });
});
