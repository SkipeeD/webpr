# AnswerInput

The single text field where a player types their answer to a target, with an inline submit. The most-used control in the game.

## Anatomy
Field (`sky-200`, `line-strong` border, `radius-md`, 56px tall, `title` text size) · inline submit button (accent, arrow icon) · helper line below (`body-sm`, `ink-faint`).

## States
- **default / focused**: autofocus when the target appears. Focus = `accent` border + `shadow-focus`.
- **submitting**: field locked, submit shows a small spinner. No double submits.
- **didn't land**: the answer matched nothing and there's still time. The field stays open with the text kept; the helper says "Didn't land. Try another." (or, for two answers in range, "Too close to call between two answers. Be more precise."), plus at most one "Did you mean …?" link. It fills the field with that answer and focuses it; the player locks it in with Enter or "Look", so they always see what they send.
- **no signal**: after the final answer misses (time ran out). Text struck through in `ink-faint` and the helper says "No signal. Not on our charts." Never red.
- **unconfirmed**: helper in `accent` "Unconfirmed object. An astronomer will check it tonight."
- **time up**: field locked with the helper "Out of time".

## Rules
- Enter submits; Esc does nothing. `autocomplete="off"`, `autocorrect="off"`, `spellcheck={false}`: browsers must not suggest answers.
- Max 60 characters. Trim on submit. Empty submit is ignored, not a miss.
- No live autocomplete or list of answers while typing: that would leak the valid set. The only suggestion is the single "Did you mean …?" after a submit that didn't land, and only for a unique start of an answer (4+ characters) or one answer just past the typo limit (`app/matching.py: suggest`).

## React
```tsx
<AnswerInput onSubmit={(text) => answer.mutate({ promptId, text })} state={state} disabled={timeUp} />
```
The consumer provides `onSubmit`, the server-derived `state` and `disabled`.

Next.js: a Client Component (`'use client'`); it uses state, effects and timers.
