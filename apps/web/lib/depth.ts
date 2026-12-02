// The survey is one continuous dive: depth is the points scored so far, so it only grows.

/** Points of travel that double the size of whatever is ahead. */
const POINTS_PER_DOUBLING = 45;

const ramp = (v: number, from: number, to: number) =>
  Math.min(1, Math.max(0, (v - from) / (to - from)));

/**
 * How something in the sky looks from here. `passed` is the viewer's depth minus the object's:
 * negative while it's still ahead, positive once the camera has gone past.
 */
export function place(passed: number) {
  const scale = 2 ** (passed / POINTS_PER_DOUBLING);
  // Fades in out of the distance, and out again as it fills the view.
  const opacity = ramp(scale, 0.05, 0.2) * (1 - ramp(scale, 3, 6));
  return { scale, opacity };
}
