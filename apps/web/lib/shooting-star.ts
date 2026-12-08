/** Where a shooting star may start, in the home scene's viewBox units. */
export const SHOOTING_AREA = { left: 420, right: 1280, top: 130, bottom: 300 };

/**
 * A new start point and heading (degrees; 0 is rightwards, 90 straight down). It always falls
 * at a slant, and from near either edge it heads inwards, so it stays on screen.
 */
export function shootingPath(random: () => number = Math.random) {
  const { left, right, top, bottom } = SHOOTING_AREA;
  const x = left + random() * (right - left);
  const y = top + random() * (bottom - top);
  const rightwards = x < 640 || (x < 1060 && random() < 0.5);
  const slant = 18 + random() * 22;
  return { x, y, angle: rightwards ? slant : 180 - slant };
}
