# Button

Buttons start actions: begin the survey, next target, share, admin actions. Use one primary button per screen.

## Variants
- **primary**: `accent` fill, `on-accent` text. The single main action ("Start tonight's survey", "Next target").
- **secondary**: transparent with a `line-strong` border, `ink` text. Alternatives ("Share", "Star log").
- **ghost**: text only in `accent`. Low-emphasis actions in rows and toolbars.
- **danger**: `danger` outline. Admin destructive actions only, always behind a confirm dialog.

## Rules
- Label = verb + noun, sentence case, max 3 words.
- Height 44px minimum (touch). Padding `space-3` × `space-5`, radius `radius-md`, `body` weight 600.
- Focus shows `shadow-focus`. Disabled is 40% opacity with no hover.
- During the 25s timer, the submit action lives inside AnswerInput, not a separate Button.

## React
```tsx
<Button variant="primary" onClick={startRun}>Start survey</Button>
<Button variant="secondary" icon={<Share2 size={18} />}>Share</Button>
```
The consumer provides the label, the handler and an optional Lucide icon.

Next.js: a Server Component by default (no state). Wrap it in a client component only when it needs a click handler.
