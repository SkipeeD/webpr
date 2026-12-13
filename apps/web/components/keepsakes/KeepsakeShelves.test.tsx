// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { nearlyThere, shelvesFor } from "@/lib/keepsakes";
import { KEEPSAKES } from "@/lib/keepsakes.fixture";
import { KeepsakeShelves } from "./KeepsakeShelves";

afterEach(cleanup);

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
});
