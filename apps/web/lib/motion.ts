// Timings that JavaScript has to wait on. They're passed to CSS as custom properties, so a
// change here retimes both sides.

/**
 * The first answer: one camera move past the astronomer's shoulder to the eyepiece, where the
 * lens opens and takes over the screen.
 */
export const DIVE = { ms: 2400, lensDelay: 1000 };

/**
 * The sky behind the lens starts short of the survey's zero and is already gliding forward as the
 * lens opens, so the dive doesn't stop and start again.
 */
export const GLIDE = { from: -90, delay: DIVE.lensDelay, duration: 2100 };
/** easeOutCubic: carries speed in from the dive and settles. */
export const EASE_GLIDE = [0.215, 0.61, 0.355, 1] as const;

/** The reveal: the camera travels deeper, spectrum shifts, the stamp lands, points count up. */
export const REVEAL = {
  travel: 1200,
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

/** Strong ease-in-out for on-screen movement (--ease-move in globals.css). */
export const EASE_TRAVEL = [0.77, 0, 0.175, 1] as const;

export function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** "Any key" skips, but not a held key, Tab or shortcuts, so the keyboard still works. */
export function isSkipKey(e: KeyboardEvent) {
  return !(e.repeat || e.key === "Tab" || e.metaKey || e.ctrlKey || e.altKey);
}
