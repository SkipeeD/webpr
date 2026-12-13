import type { PlayerKeepsakes } from "./keepsakes";

// Test data only: a player's keepsakes as drawn in the Keepsakes design. Never imported by the app.

/** Keyed by keepsake id. */
export const KEEPSAKES: PlayerKeepsakes = {
  "nights-in-a-row": { kept: { survey: 118, date: "7 Nov" }, step: 1 },
  "after-midnight": { kept: { survey: 96, date: "16 Oct" } },
  "came-back": { kept: { survey: 103, date: "23 Oct" } },
  "hundred-targets": { kept: { survey: 131, date: "20 Nov" } },
  shared: { kept: { survey: 141, date: "30 Nov", isNew: true } },
  "no-miss": { progress: { value: 6, goal: 7, text: "Your best: 6 of 7" } },
  quick: { progress: { value: 4, goal: 7, text: "Your best: 4 of 7" } },
  "ring-orbit": { kept: { survey: 12, date: "25 Jul" } },
  "ring-solar": { kept: { survey: 14, date: "27 Jul" } },
  "ring-interstellar": { kept: { survey: 40, date: "22 Aug" } },
  "ring-nebula": { kept: { survey: 88, date: "8 Oct" } },
  "ring-galaxy": {
    progress: { value: 9.8, goal: 10, text: "Deepest so far: 9.8 of 10 bn ly" },
  },
  "ring-redshift": {
    progress: { value: 9.8, goal: 12, text: "Deepest so far: 9.8 of 12 bn ly" },
  },
  "only-one": { kept: { survey: 52, date: "3 Sep" } },
  "three-rare": { kept: { survey: 109, date: "29 Oct" } },
  "rare-run": { progress: { value: 3, goal: 7, text: "Best run: 3 nights" } },
  "end-white-dwarf": { kept: { date: "12 Nov" } },
  "strip-three": { kept: { date: "26 Nov" } },
  "end-black-hole": {
    progress: { value: 17.5, goal: 20, text: "Your heaviest: 17.5 of 20 M☉" },
  },
  "nights-10": { kept: { survey: 139, date: "28 Nov" } },
  "nights-50": { progress: { value: 12, goal: 50, text: "12 of 50 nights" } },
  "nights-100": {
    progress: { value: 12, goal: 100, text: "12 of 100 nights" },
  },
  "nights-365": {
    progress: { value: 12, goal: 365, text: "12 of 365 nights" },
  },
};
