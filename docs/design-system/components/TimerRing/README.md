# TimerRing

The 25-second countdown for a target: a ring that drains clockwise around the remaining seconds.

## Rules
- The ring is `accent` on a `line` track, 4px stroke, 64px diameter (48px on mobile). Seconds in `num-lg`, `ink`.
- Under 5 seconds the number turns `accent-strong` and the ring pulses once per second. **Never red.**
- The deadline comes from the server (`round.start` / `next` response). The client renders `deadline − now` and never decides that time is up; the server does.
- Drain linearly with `requestAnimationFrame`. Pause nothing when the tab is hidden: time keeps running server-side, so the ring must match on return.
- `aria-live="polite"` announces only at 10s and 5s.

## React
```tsx
<TimerRing deadline={run.deadline} serverOffsetMs={clock.offset} onExpire={lockInput} />
```
The consumer provides the server deadline and the measured clock offset.

Next.js: a Client Component (`'use client'`); it uses state, effects and timers.
