// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PlayerStar } from "@/components/multiplayer/PlayerStar";
import { RecapView } from "@/components/survey/RecapView";
import { RevealView } from "@/components/survey/RevealView";
import { SurveyRun } from "@/components/survey/SurveyRun";
import { DIVE, LEAVE_MS } from "@/lib/motion";
import type { SurveyApi, SurveyResult } from "@/lib/survey";

/** Seven scored answers for the fake API: one per tier, plus a miss. */
const RESULTS: SurveyResult[] = [
  { answer: "Brazil", tier: "orbit", points: 10 },
  { answer: "Enceladus", tier: "interstellar", points: 45 },
  { answer: "Caro-Kann", tier: "nebula", points: 65 },
  { answer: "Hyoid", tier: "galaxy", points: 85 },
  { answer: "Timbuktu", tier: null, points: 0 },
  { answer: "Twelfth Night", tier: "solar", points: 25 },
  { answer: "Sporange", tier: "redshift", points: 100 },
];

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

/** Lets the fake API's promises settle. */
const flush = () => act(async () => {});

/** Tonight's survey from the sample results, without a server. */
function fakeApi(): SurveyApi {
  let position = 0;
  let total = 0;
  return {
    today: async () => ({
      date: "2026-12-01",
      number: 1,
      prompt_count: 7,
      run: null,
    }),
    next: async () => {
      position += 1;
      return {
        prompt_id: position,
        position,
        prompt_count: 7,
        text: "Name a moon of Saturn",
        category: "science",
        deadline_at: "2026-12-01T20:00:25Z",
        seconds_left: 25,
      };
    },
    shared: async () => [],
    chart: async (position) => ({
      position,
      prompt: "Name a moon of Saturn",
      total: 3,
      answers: [
        {
          answer: "Titan",
          share: 0.4,
          tier: "orbit",
          points: 10,
          yours: false,
        },
        {
          answer: "Enceladus",
          share: 0.05,
          tier: "interstellar",
          points: 45,
          yours: true,
        },
        {
          answer: "Ymir",
          share: 0.001,
          tier: "redshift",
          points: 100,
          yours: false,
        },
      ],
    }),
    answer: async (promptId, text) => {
      if (text === "nope")
        return {
          position: promptId,
          status: "retry",
          tier: null,
          points: 0,
          distance_ly: 0,
          answer: null,
          reason: "unknown",
          share: null,
          most_common: [],
          suggestion: "Enceladus",
          total_points: null,
          finished: false,
        };
      const r = RESULTS[promptId - 1];
      total += r.points;
      return {
        position: promptId,
        status: r.tier ? "accepted" : "miss",
        tier: r.tier,
        points: r.points,
        distance_ly: r.points * 20_000_000,
        answer: r.answer,
        reason: r.tier ? "matched" : "unknown",
        share: 0.03,
        most_common: [{ answer: "Titan", share: 0.4 }],
        suggestion: null,
        total_points: total,
        finished: promptId === 7,
      };
    },
  };
}

async function startRun() {
  render(<SurveyRun api={fakeApi()} />);
  await flush();
}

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

  it("collapses a burst star and brings it back as its next stage", () => {
    vi.useFakeTimers();
    const burst = {
      ...star,
      kind: "supernova" as const,
      fx: "blow" as const,
      then: { kind: "blackHole" as const, mass: 25, size: 170 },
    };
    const { container } = render(<PlayerStar seat={seat} star={burst} />);
    const body = container.querySelector(".star-motion")!;
    expect(body.classList).toContain("star-blow");

    act(() => void vi.advanceTimersByTime(2200));
    expect(body.classList).toContain("star-collapse");
    expect(screen.getByRole("img", { name: /^Supernova/ })).toBeDefined();

    act(() => void vi.advanceTimersByTime(720));
    expect(screen.getByRole("img", { name: /^Black hole/ })).toBeDefined();
    // The same element all the way: nothing is swapped out around the picture.
    expect(container.querySelector(".star-motion")).toBe(body);
    vi.useRealTimers();
  });
});

describe("RevealView", () => {
  const view = (onNext: () => void) => (
    <RevealView
      number={1}
      target={4}
      prompt={{ lead: "Name a bone in the", emphasis: "human body" }}
      result={RESULTS[3]}
      total={205}
      onNext={onNext}
    />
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

describe("SurveyRun first dive", () => {
  const dive = async () => {
    vi.useFakeTimers();
    await startRun();
    const sky = screen.getByRole("img", {
      name: /through the eyepiece/i,
      hidden: true,
    });
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: /look/i }));
    await flush();
    return sky;
  };
  const reveal = () => screen.queryByRole("button", { name: /next target/i });

  it("goes from the telescope into the same sky", async () => {
    const sky = await dive();
    expect(reveal()).toBeNull();
    act(() => void vi.advanceTimersByTime(DIVE.ms));
    expect(reveal()).not.toBeNull();
    expect(screen.getByRole("img", { name: /through the eyepiece/i })).toBe(
      sky,
    );
  });

  it("shows nothing of the sky while still at the telescope", async () => {
    await startRun();
    const sky = screen.getByRole("img", {
      name: /through the eyepiece/i,
      hidden: true,
    });
    expect(sky.querySelector('[style*="visibility: visible"]')).toBeNull();
  });

  it("can be skipped with a key", async () => {
    await dive();
    press();
    expect(reveal()).not.toBeNull();
  });
});

describe("SurveyRun dive", () => {
  it("keeps one sky from the first reveal on, and only goes deeper", async () => {
    reducedMotion = true;
    vi.useFakeTimers();
    await startRun();
    const submit = async () => {
      fireEvent.change(screen.getByRole("textbox"), { target: { value: "x" } });
      fireEvent.click(screen.getByRole("button", { name: /look/i }));
      await flush();
    };
    const sky = () =>
      screen.getByRole("img", { name: /through the eyepiece/i });
    await submit();
    act(() => void vi.advanceTimersByTime(0));
    const first = sky();
    expect(first.getAttribute("data-depth")).toBe("10");
    act(() => void vi.advanceTimersByTime(0));
    press();
    await flush();
    expect(sky()).toBe(first);
    expect(first.getAttribute("data-depth")).toBe("10");
    await submit();
    expect(sky()).toBe(first);
    expect(first.getAttribute("data-depth")).toBe("55");
  });
});

describe("Between targets", () => {
  it("lets the answered card fade before removing it", async () => {
    vi.useFakeTimers();
    await startRun();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: /look/i }));
    await flush();
    // The dive, then the reveal: its timer only starts once the dive has ended.
    act(() => void vi.advanceTimersByTime(DIVE.ms));
    act(() => void vi.advanceTimersByTime(1500));
    press();
    await flush();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: /look/i }));
    await flush();
    const card = document.querySelector(".leaving-hud");
    expect(card?.querySelector("input")?.value).toBe("x");
    act(() => void vi.advanceTimersByTime(LEAVE_MS));
    expect(document.querySelector(".leaving-hud")).toBeNull();
  });
});

describe("An answer that didn't land", () => {
  it("keeps the target open and offers one suggestion", async () => {
    await startRun();
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "nope" },
    });
    fireEvent.click(screen.getByRole("button", { name: /look/i }));
    await flush();
    expect(screen.getByText(/did you mean this/i)).toBeTruthy();
    // Ready to try again without clicking back into the field.
    expect(document.activeElement).toBe(screen.getByRole("textbox"));
    // The suggestion replaces what was typed; nothing is sent until the player locks it in.
    const field = screen.getByRole<HTMLInputElement>("textbox");
    expect(field.value).toBe("Enceladus");
    expect(screen.queryByRole("button", { name: /did you mean/i })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /look/i }));
    await flush();
    expect(screen.queryByText(/did you mean this/i)).toBeNull();
  });
});

describe("RecapView", () => {
  it("opens the whole chart for an answer", async () => {
    render(<RecapView number={1} results={RESULTS} api={fakeApi()} />);
    fireEvent.click(screen.getByRole("button", { name: /enceladus/i }));
    await flush();
    expect(screen.getByText("Ymir")).toBeTruthy();
    expect(screen.getByText(/← yours/)).toBeTruthy();
    expect(screen.getByText(/3 answers on the chart/)).toBeTruthy();
    // Filter to the rare ones.
    fireEvent.click(screen.getByRole("button", { name: /^Redshift 1$/ }));
    expect(screen.getByText("Ymir")).toBeTruthy();
    expect(screen.queryByText("Titan")).toBeNull();
  });
});

describe("Kept tonight", () => {
  it("names the keepsakes the survey kept, at the step reached", () => {
    render(
      <RecapView
        number={1}
        results={RESULTS}
        kept={[
          { keepsake_id: "no-miss", step: 0 },
          { keepsake_id: "nights-in-a-row", step: 1 },
        ]}
        api={fakeApi()}
      />,
    );
    expect(screen.getByRole("heading", { name: "Kept tonight" })).toBeTruthy();
    expect(screen.getByText("Refractor")).toBeTruthy();
  });
});
