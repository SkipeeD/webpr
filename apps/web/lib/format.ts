/** 1 point = 20 million light-years (docs/design-system/2-scoring.md). */
export const LY_PER_POINT = 20_000_000;
/** A perfect survey: 7 × 100 points. */
export const MAX_POINTS = 700;
export const TARGETS_PER_SURVEY = 7;

/** Brand-book distance format: "650 million ly", "1.3 billion ly". */
export function formatLy(points: number): string {
  const ly = points * LY_PER_POINT;
  if (ly === 0) return "0 ly";
  if (ly < 1_000_000_000) return `${Math.round(ly / 1_000_000)} million ly`;
  return `${(ly / 1_000_000_000).toFixed(1)} billion ly`;
}

/** Points with a sign: "+65", or "0" for a miss. */
export function formatPoints(points: number): string {
  return points > 0 ? `+${points}` : "0";
}
