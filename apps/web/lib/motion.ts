// Timings that JavaScript has to wait on. They're passed to CSS as custom properties, so a
// change here retimes both sides.

/** The zoom out of a screen after an answer is submitted. */
export const DIVE_OUT_MS = 550;

/** "Looking through": settle and lean in, then dive through the glass. */
export const THROUGH_DELAY_MS = 750;
export const THROUGH_MS = 450;
export const LOOKING_MS = THROUGH_DELAY_MS + THROUGH_MS;

/** The reveal: camera arrives, spectrum shifts, the stamp lands, points count up. */
export const REVEAL = {
  shiftDelay: 200,
  shift: 700,
  stampDelay: 750,
  stamp: 240,
  countDelay: 850,
  count: 350,
};
export const REVEAL_MS = REVEAL.countDelay + REVEAL.count;

/** The brand book's entrance curve (--ease-entrance in globals.css). */
export const EASE_ENTRANCE = [0.2, 0.8, 0.2, 1] as const;

export function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** "Any key" skips, but not a held key, Tab or shortcuts, so the keyboard still works. */
export function isSkipKey(e: KeyboardEvent) {
  return !(e.repeat || e.key === "Tab" || e.metaKey || e.ctrlKey || e.altKey);
}
