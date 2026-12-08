// Every shared curve, and every timing JavaScript has to wait on. They're passed to CSS as custom
// properties, so a change here retimes both sides.

type Curve = readonly [number, number, number, number];

/** The brand book's entrance curve. */
export const EASE_ENTRANCE: Curve = [0.2, 0.8, 0.2, 1];
/** Strong ease-in-out for short moves on screen. */
export const EASE_MOVE: Curve = [0.77, 0, 0.175, 1];
/** easeInOutCubic: the camera's long moves, the dive into the eyepiece and every trip after. */
export const EASE_DIVE: Curve = [0.645, 0.045, 0.355, 1];
/** easeOutCubic: carries speed in from the dive and settles. */
export const EASE_GLIDE: Curve = [0.215, 0.61, 0.355, 1];
/** Strong ease-out for catching up at once. */
export const EASE_OUT: Curve = [0.23, 1, 0.32, 1];

const cubic = (c: Curve) => `cubic-bezier(${c.join(", ")})`;

/** Set on <html>, so stylesheets use the same curves. */
export const EASING_VARS = {
  "--ease-entrance": cubic(EASE_ENTRANCE),
  "--ease-move": cubic(EASE_MOVE),
  "--ease-dive": cubic(EASE_DIVE),
};

/**
 * The first answer: one camera move past the astronomer's shoulder to the eyepiece, where the
 * lens opens and takes over the screen.
 */
export const DIVE = { ms: 3000, lensDelay: 1100, lensFade: 600, hudFade: 200 };

/**
 * The eyepiece's radius, in the scene's viewBox units, at the moment the lens starts, so the lens
 * opens exactly from it whatever DIVE's timings are. The eyepiece is 9 units and the camera ends
 * at 8x (dive-zoom in globals.css), on a curve close to easeInOutCubic.
 */
export function eyepieceRadius(lensDelay: number, ms: number) {
  const t = Math.min(1, lensDelay / ms);
  const eased = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
  return 9 * (1 + 7 * eased);
}

/**
 * The sky behind the lens starts short of the survey's zero and is already gliding forward as the
 * lens opens, so the dive doesn't stop and start again.
 */
export const GLIDE = { from: -90, delay: DIVE.lensDelay, duration: 2100 };
/** The reveal: the camera travels deeper, spectrum shifts, the stamp lands, points count up. */
export const REVEAL = {
  travel: 1200,
  shiftDelay: 200,
  shift: 700,
  stampDelay: 750,
  stamp: 450,
  countDelay: 850,
  count: 350,
};
export const REVEAL_MS = REVEAL.countDelay + REVEAL.count;
/** The home screen's words and cards fade away before the survey takes over the scene. */
export const HOME_LEAVE_MS = 550;
/** Skipping the reveal: the camera hurries the rest of the way. */
export const CATCH_UP_MS = 200;
/** The question and card just answered fade away under the reveal. */
export const LEAVE_MS = 150;
/** The recap replays the night's dive, once the page has arrived. */
export const REPLAY = { delay: 300, ms: 1500 };

/**
 * Log in and register. Nothing celebrates until the server has said yes; after that the typed
 * stars are recognised (log in only), fall together and light the player's star.
 */
export const AUTH = {
  failed: 1100,
  recognise: 1200,
  collapse: 950,
  ignite: 1250,
  rekindle: 1150,
  /** A returning Google player's name is written out for them, letter by letter. */
  letter: 110,
  drawn: 600,
};

/** Observatory: the picked planet flies from its place in the row to the middle. */
export const PLANET_FLY_MS = 950;

export function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** "Any key" skips, but not a held key, Tab or shortcuts, so the keyboard still works. */
export function isSkipKey(e: KeyboardEvent) {
  return !(e.repeat || e.key === "Tab" || e.metaKey || e.ctrlKey || e.altKey);
}
