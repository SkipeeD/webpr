# ResultRow

One target on the recap screen: the prompt, what the player answered, the tier and the distance it added.

## Anatomy
Prompt (`body-sm`, `ink-muted`) · answer (`title` weight 600, `ink`) · TierBadge `sm` · added distance (`num-sm`). On wide screens, add a small SpectrumMeter.

## States
- **hit**: answer + TierBadge + `+1.3 billion ly`.
- **no signal**: answer struck through in `ink-faint`, label "No signal", distance `+0 ly`.
- **unconfirmed**: answer in `ink`, label "Unconfirmed" in `accent`, distance "pending".

Tap or click a row to open the target's full answer distribution (visx bar chart, the player's answer highlighted, the top 10 answers shown, the rest grouped).

Next.js: a Server Component by default (no state). Wrap it in a client component only when it needs a click handler.
