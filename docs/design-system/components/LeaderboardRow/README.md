# LeaderboardRow

A player on the daily or survey-team leaderboard.

## Anatomy
Rank (`num-sm`, `ink-muted`; top 3 in `ink`) · avatar (initials on `sky-200`, `radius-pill`, 32px) · display name (`body`, `ink`) · nights observed (`body-sm`, `ink-faint`) · survey distance (`num-sm`, `ink`, right-aligned).

## Rules
- The current player's row is always visible: pinned to the bottom of the list if off-screen, highlighted with a `sky-200` background and an `accent` rank.
- Sort by points, then by total answer time (faster wins ties).
- No tier colours here: a leaderboard is about distance, not one answer.
- Display names are user content: truncate with an ellipsis at one line and never render HTML.

Next.js: a Server Component by default (no state). Wrap it in a client component only when it needs a click handler.
