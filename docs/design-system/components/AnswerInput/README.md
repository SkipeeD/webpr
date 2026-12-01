# AnswerInput

The single text field where a player types their answer to a target, with an inline submit. The most-used control in the game.

## Anatomy
Field (`sky-200`, `line-strong` border, `radius-md`, 56px tall, `title` text size) · inline submit button (accent, arrow icon) · helper line below (`body-sm`, `ink-faint`).

## States
- **default / focused**: autofocus when the target appears. Focus = `accent` border + `shadow-focus`.
- **submitting**: field locked, submit shows a small spinner. No double submits.
- **no signal**: after the server rejects. Text struck through in `ink-faint` and the helper says "No signal. Not on our charts." Never red.
- **unconfirmed**: helper in `accent` "Unconfirmed object. An astronomer will check it tonight."
- **time up**: field locked with the helper "Out of time".

## Rules
- Enter submits; Esc does nothing. `autocomplete="off"`, `autocorrect="off"`, `spellcheck={false}`: browsers must not suggest answers.
- Max 60 characters. Trim on submit. Empty submit is ignored, not a miss.
- Never show suggestions or autocomplete from our data. That would leak the valid set.

## React
```tsx
<AnswerInput onSubmit={(text) => answer.mutate({ promptId, text })} state={state} disabled={timeUp} />
```
The consumer provides `onSubmit`, the server-derived `state` and `disabled`.

Next.js: a Client Component (`'use client'`); it uses state, effects and timers.
