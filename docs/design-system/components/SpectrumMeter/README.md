# SpectrumMeter

The signature graphic: a spectrum bar whose dark absorption lines slide toward red as the answer gets rarer. It is how real astronomers measure redshift, and it is how Redshift shows a score.

## Behaviour
- Bar: a left-to-right gradient through the six tier colours on a `radius-pill` track, 16px tall (40px on the reveal).
- Four absorption lines in `sky-000`, 3px wide, at fixed rest positions. Shift = `tierIndex / 5 × 22%` of the bar width.
- On reveal the lines animate from rest to their shift over 700ms (`cubic-bezier(0.2,0.8,0.2,1)`), then the TierBadge lands.
- Reduced motion: jump straight to the final position.
- A thin `ink-faint` marker under the bar shows the rest position, so the shift is visible.

## Where it appears
The reveal after each answer (large), the recap row for each target (small), and the share image.

## React
```tsx
<SpectrumMeter tier="galaxy" size="lg" animate />
```

Next.js: a Client Component (`'use client'`); it uses state, effects and timers.
