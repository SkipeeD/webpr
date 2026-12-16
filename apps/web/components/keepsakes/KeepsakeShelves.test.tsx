// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { nearlyThere, shelvesFor } from "@/lib/keepsakes";
import { KEEPSAKES } from "@/lib/keepsakes.fixture";
import { KeepsakeShelves } from "./KeepsakeShelves";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  refresh.mockClear();
});

const shelves = shelvesFor(KEEPSAKES);
const setup = () =>
  render(<KeepsakeShelves shelves={shelves} near={nearlyThere(shelves)} />);

describe("KeepsakeShelves", () => {
  it("draws every keepsake, kept or not", () => {
    setup();
    const total = shelves.reduce((n, s) => n + s.items.length, 0);
    // The three nearly there appear twice: above the shelves and on them.
    expect(screen.getAllByRole("button", { expanded: false })).toHaveLength(
      total + 3,
    );
    expect(
      screen.getByRole("button", { name: "Logbook, kept, new" }),
    ).toBeTruthy();
  });

  it("opens one page at a time, and Escape closes it back onto its keepsake", () => {
    setup();
    const lantern = screen.getByRole("button", { name: "Red lantern, kept" });
    fireEvent.click(lantern);
    expect(
      screen.getByRole("region", { name: "Red lantern" }).textContent,
    ).toContain("Finish a survey after midnight.");

    fireEvent.click(screen.getByRole("button", { name: "Thermos, kept" }));
    expect(screen.queryByRole("region", { name: "Red lantern" })).toBeNull();
    expect(screen.getByRole("region", { name: "Thermos" })).toBeTruthy();

    fireEvent.keyDown(document, { key: "Escape" });
    // The shelves are named sections, so they're regions too: ask for the page itself.
    expect(screen.queryByRole("region", { name: "Thermos" })).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Thermos, kept" }),
    );
  });

  it("shows how far along an unkept keepsake is", () => {
    setup();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Pulsar, not yet kept. Best run: 3 nights",
      }),
    );
    const page = screen.getByRole("region", { name: "Pulsar" });
    expect(page.textContent).toContain("Nearly there");
    expect(page.textContent).toContain("Best run: 3 nights");
  });

  it("takes the new tag off a keepsake once it is pressed, and tells the server", async () => {
    const post = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", post);
    setup();
    // Shown in its slot on the shelf (a keepsake nearly there is not new).
    const logbook = () =>
      screen.queryByRole("button", { name: "Logbook, kept, new" });
    expect(logbook()).toBeTruthy();

    fireEvent.click(logbook()!);
    expect(
      screen.queryByRole("button", { name: "Logbook, kept, new" }),
    ).toBeNull();
    expect(post).toHaveBeenCalledWith("/api/me/keepsakes/shared/seen", {
      method: "POST",
    });
    // Not while its page is opening; once it is shut.
    await new Promise((r) => setTimeout(r, 20));
    expect(refresh).not.toHaveBeenCalled();
    fireEvent.keyDown(document, { key: "Escape" });
    await vi.waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("does not ask again for a keepsake that is not new", () => {
    const post = vi.fn();
    vi.stubGlobal("fetch", post);
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Red lantern, kept" }));
    expect(post).not.toHaveBeenCalled();
  });
});
