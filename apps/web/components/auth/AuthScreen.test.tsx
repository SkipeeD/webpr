// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthScreen } from "./AuthScreen";

beforeEach(() => {
  vi.useFakeTimers();
  // Reduced motion: only the mock server's delay is left to wait for.
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));
const serverReplies = () => act(() => vi.advanceTimersByTimeAsync(2000));
const heading = () => screen.getByRole("heading").textContent;

function logInWith(password: string) {
  render(<AuthScreen initialMode="login" />);
  type(/observer name/i, "Mira");
  type(/^password/i, password);
  click(/find my star/i);
}

describe("AuthScreen", () => {
  it("logs in once the server accepts", async () => {
    logInWith("orbit-77");
    expect(heading()).toBe("Return to your sky");
    await serverReplies();
    expect(heading()).toBe("Welcome back.");
  });

  it("skips the celebration on a key press", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    logInWith("orbit-77");
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(heading()).toBe("Return to your sky");
    fireEvent.keyDown(window, { key: "Enter" });
    expect(heading()).toBe("Welcome back.");
  });

  it("stays on the form when the details don't match", async () => {
    logInWith("wrong");
    await serverReplies();
    expect(screen.getByRole("alert").textContent).toMatch(/don’t match/);
  });

  it("won't register passwords that differ", () => {
    render(<AuthScreen initialMode="register" />);
    type(/observer name/i, "Mira");
    type(/^email/i, "mira@example.com");
    type(/^password/i, "orbit-77");
    type(/^confirm/i, "orbit-78");
    click(/ignite my star/i);
    expect(screen.getByRole("alert").textContent).toMatch(/line up/);
  });

  it("asks a first-time Google player to name their star", async () => {
    render(<AuthScreen initialMode="register" />);
    click(/continue with google/i);
    await serverReplies();
    type(/observer name/i, "Mira");
    click(/ignite my star/i);
    await serverReplies();
    expect(heading()).toBe("A star is born.");
  });

  it("drops a pending check when the tab changes", async () => {
    logInWith("orbit-77");
    click(/^register$/i);
    await serverReplies();
    expect(heading()).toBe("Light your first star");
  });
});
