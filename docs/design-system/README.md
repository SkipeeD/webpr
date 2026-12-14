# Redshift

Redshift is a daily browser trivia game that rewards correct but uncommon answers. The player is an astronomer scanning the sky: obvious answers are nearby objects like the Moon, and rare ones reach nebulae, galaxies and finally the edge of the observable universe.

This system is the single reference for everyone building Redshift: the game client, the admin tool, share cards, the backend and the AI services. Read this page first, then the section for your area.

| Section | Read it when you are… |
| --- | --- |
| Brand book (this page) | building or reviewing anything a player or admin sees |
| Tech stack & architecture | choosing a library, adding a service, touching data or infra |
| Game & scoring rules | touching rarity, tiers, timers, matching or anti-cheat |
| Team conventions | opening a PR, naming things, adding config, writing tests |
| Components | building UI: copy the patterns, use the tokens |

Rule zero: **never hard-code a colour, size or font.** Use the tokens (CSS variables) below. If a token is missing, add it here first, then use it.

## The game in one paragraph

Every day at 00:00 Romanian time, all players get the same **seven prompts** ("Name a country in South America"). Each prompt has a **25-second** server-side timer and accepts one typed answer. Every accepted answer falls into one of six **rarity tiers**. Each tier is worth fixed points, and each point adds 20 million light-years to the player's survey. A perfect day reaches 14 billion light-years, roughly the edge of the observable universe. Full rules: *Game & scoring rules*.

## The tier scale

The heart of the brand. Tiers run from blue-white (near) to deep red (far), mirroring real redshift.

| Tier | Points | Adds | Colour token | Icon (Lucide) | Feels like |
| --- | --- | --- | --- | --- | --- |
| Orbit | 10 | 200 million ly | `tier-orbit` | `moon` | the answer everyone gave |
| Solar system | 25 | 500 million ly | `tier-solar` | `orbit` | common, but not the first thought |
| Interstellar | 45 | 900 million ly | `tier-interstellar` | `star` | a good, solid pick |
| Nebula | 65 | 1.3 billion ly | `tier-nebula` | `cloud` | genuinely uncommon |
| Galaxy | 85 | 1.7 billion ly | `tier-galaxy` | `sparkles` | rare, impressive |
| Redshift | 100 | 2.0 billion ly | `tier-redshift` | `scan` | almost nobody said it |

- A tier is always shown as **colour + icon + name**, never colour alone (colour-blind players, and Orbit and Solar system are both near-white).
- Tier colours are **reserved for rarity.** Never use them for buttons, links, errors, charts of other things or decoration.
- The Lucide icons are stand-ins until we draw a custom tier icon set.

## Voice and content

Calm observatory, quietly nerdy. Short sentences, present tense, sentence case everywhere (never Title Case, never ALL CAPS in body copy).

| Thing | We call it | Example copy |
| --- | --- | --- |
| The daily game | Tonight's survey | "Tonight's survey: 7 targets." |
| A prompt | Target | "Target 3 of 7" |
| Total score | Survey distance | "You reached 8.4 billion light-years." |
| Top tier (100 pts) | Redshift, the game's namesake, like Krillion's "One in a Krillion" | "Redshift. Almost nobody saw that one." |
| Wrong answer / timeout | No signal | "No signal. "Guyanna" isn't on our charts." |
| Answer in moderation | Unconfirmed object | "Unconfirmed object. An astronomer will check it tonight." |
| Streak | Nights observed | "12 nights observed" |
| Streak freeze | Cloudy night | "You have 1 cloudy night saved." |
| Friend leaderboard | Survey team | |
| Daily archive | Star log | |
| Multiplayer | Stargazing online | "Join session K7Q2" |
| Planet fun facts | Observatory | "Pick a planet to bring it closer." |
| Achievements | Messier catalogue | "M31 unlocked: answered Andromeda" |

Number formatting (always in the mono face):
- Below 1 billion: `650 million ly`. From 1 billion up: `1.3 billion ly`, one decimal.
- Points: plain integers, `+65`.
- Timer: whole seconds, `17`.

Wrong is never red. Red means *far* in this game, so a miss is neutral (`ink-faint`, struck through). Red on a miss would read as a great answer.

## Visual foundations

**Star atlas.** Redshift has one theme, *Night*: an indigo night sky with scattered stars, and the player's **logbook** on top of it. A very faint grain of random noise lies over the whole app (`body::after`). No repeating dot patterns: they read as a grid of squares and tire the eyes. Surfaces step up from `sky-000` (page) to `sky-100` (panels) to `sky-200` (raised, and the bottom of the sky gradient). Hairlines use `line`, and control borders on the sky use `line-strong` (3:1 against `sky-200`).

**The logbook.** Anything the player writes or keeps sits on ruled cream `paper`, slightly tilted (−2° to 3°), with a hard offset shadow instead of a blur: `shadow-paper` (accent) for cards that hold an action, `shadow-paper-quiet` (blue) for cards that only inform. Text on paper uses the `paper-ink` family; printed labels use `paper-label`; ruled lines use `paper-rule` (the `.ruled` class in the web app).

**Colour roles**
- `accent` (atlas pink) marks everything you can interact with: primary buttons, links, the timer, the depth marker. Text on it uses `on-accent`. As text, use `accent` only on `sky-000`; on `sky-100` and `sky-200` use `accent-strong`. On paper, use `paper-accent`.
- `focus` (yellow) is the keyboard focus outline: 3px, offset 3px.
- Tier colours mark rarity only (see above).
- `danger` (violet) is for destructive admin actions only: delete prompt, ban player. Not pink (that's the accent) and not red (that's a tier).
- Text: `ink` (primary), `ink-muted` (secondary), `ink-faint` (hints, captions, overlines, misses; 12px and up only).
- On paper, tiers use their `tier-*-paper` shade as a rubber stamp (border + text + icon + name). The night `tier-*` colours are for fills on the sky.
- `scene-*` colours are for the illustrations only. Never use them in UI.

**Type**
- **Instrument Serif** (`--font-serif`) for the voice of the atlas: the wordmark, prompts, the recap distance. Italic for the wordmark and for the key words of a prompt ("Name a country in *South America*").
- **DM Sans** (`--font-text`) for UI and body text: buttons, paragraphs.
- **DM Mono** (`--font-mono`) for every number and printed label: light-years, points, timer, overlines. Numbers should feel like instrument readouts.
- **Caveat** (`--font-hand`) only for what the player writes: their answers, and handwritten counts in the logbook.
- Styles: `display-xl` (wordmark), `display-lg` (recap distance), `display-md` (prompt), `title`, `lede`, `body`, `body-sm`, `button`, `label`, `num-xl` (the score on the reveal), `num-lg`, `num-md` (timer), `num-sm`, `num-xs`, `hand-lg`, `hand-md`.

**Space, shape, depth**
- 4px grid: `space-1` (4) to `space-16` (64). Card padding `space-6`, gaps between cards `space-4`.
- Radii: buttons are pills (`radius-pill`) with a 2px outline (`ink` on the sky, `paper-ink` on paper). Logbook paper and stamps are square. `radius-sm`/`md`/`lg` remain for admin UI.
- Elevation is print, not light: logbook paper uses hard offset shadows (`shadow-paper`, `shadow-paper-quiet`). Use `shadow-panel` only for floating layers (dialogs, popovers).

**Motion** (no tokens; use these values)
- 120ms for hovers and presses, 240ms for panels and state changes, 600–900ms for the reveal.
- Easing: `cubic-bezier(0.2, 0.8, 0.2, 1)` for entrances; linear only for the timer.
- **The reveal** (after each answer): the starfield zooms forward, the spectrum lines slide right to the tier's shift, the tier badge lands, then points count up in mono. Total ≤ 1.2s, skippable by any key.
- Honour `prefers-reduced-motion`: no zoom, no parallax, instant values, fades only.

**The scenes** behind every game screen are flat vector illustrations (inline SVG, `scene-*` and sky tokens): the astronomer at the telescope (home, first target), the dive into the eyepiece (while an answer is checked), and the view inside the lens (the reveal and later targets, which get deeper and redder). Lens rims are printed slightly off-register in pink and blue. Never put scenes behind admin screens.

**Imagery.** Deep tiers (Nebula, Galaxy, Redshift) may use real telescope images behind tier cards. Many NASA images are public domain. ESA/Hubble and ESA/Webb images are CC BY 4.0, so a credit line is required (`label` style, `ink-faint`, bottom-right). Keep the source URL in the asset's README.

**Accessibility**
- Text contrast ≥ 4.5:1 on its surface. Every text token here passes on `sky-000`, `sky-100` and `sky-200`.
- Tiers: colour + icon + name, always.
- The answer input autofocuses, Enter submits, and Esc does nothing (no accidental skips).
- The timer announces through `aria-live="polite"` at 10s and 5s only, not every second.

## Iconography

[Lucide](https://lucide.dev) outline icons at 1.5px stroke, sized 12–24px, coloured `ink-muted` by default and `accent` when interactive. The astronomer (yellow knitted hat, pink scarf, seen from behind) is the only character. Don't add others.

## Using the system in code

The web app is Next.js (App Router). Load the fonts with `next/font` in the root layout, so they're self-hosted and exposed as the token variables:

```tsx
// apps/web/app/layout.tsx
import { Caveat, DM_Mono, DM_Sans, Instrument_Serif } from 'next/font/google';
import './globals.css'; // imports tokens.css

const serif = Instrument_Serif({ subsets: ['latin', 'latin-ext'], weight: '400', style: ['normal', 'italic'], variable: '--font-instrument-serif' });
const text = DM_Sans({ subsets: ['latin', 'latin-ext'], weight: ['400', '500', '700'], variable: '--font-dm-sans' });
const mono = DM_Mono({ subsets: ['latin', 'latin-ext'], weight: ['400', '500'], variable: '--font-dm-mono' });
const hand = Caveat({ subsets: ['latin', 'latin-ext'], weight: ['500', '700'], variable: '--font-caveat' });

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="night" className={`${serif.variable} ${text.variable} ${mono.variable} ${hand.variable}`}>
      <body className="bg-sky-0 text-ink font-text">{children}</body>
    </html>
  );
}
```

`latin-ext` covers Romanian diacritics (ă, ș, ț). Copy `tokens.css` from this system into `apps/web/app/tokens.css` and map it in Tailwind, so classes and CSS variables stay one source. In the copied file, point the four `--font-*` families at the `next/font` variables (`var(--font-instrument-serif)` and so on). The web app maps colours in `globals.css` with Tailwind v4 `@theme inline`; the excerpt below shows the idea:

```js
// tailwind.config.js (excerpt)
theme: {
  colors: {
    sky: { 0: 'var(--sky-000)', 1: 'var(--sky-100)', 2: 'var(--sky-200)' },
    line: { DEFAULT: 'var(--line)', strong: 'var(--line-strong)' },
    ink: { DEFAULT: 'var(--ink)', muted: 'var(--ink-muted)', faint: 'var(--ink-faint)' },
    accent: { DEFAULT: 'var(--accent)', strong: 'var(--accent-strong)', on: 'var(--on-accent)' },
    danger: 'var(--danger)',
    tier: {
      orbit: 'var(--tier-orbit)', solar: 'var(--tier-solar)', interstellar: 'var(--tier-interstellar)',
      nebula: 'var(--tier-nebula)', galaxy: 'var(--tier-galaxy)', redshift: 'var(--tier-redshift)',
    },
  },
  fontFamily: { display: 'var(--font-display)', mono: 'var(--font-mono)' },
  borderRadius: { sm: 'var(--radius-sm)', md: 'var(--radius-md)', lg: 'var(--radius-lg)', full: 'var(--radius-pill)' },
}
```

When a token changes here, re-copy `tokens.css` in the same PR.

## Share card

The result people paste into chats, Wordle-style:

```
Redshift #142 · 8.4 billion ly
🟦🟨🟧🟥⬛🟧🟫
```

Emoji per tier: Orbit 🟦 · Solar system ⬜ · Interstellar 🟨 · Nebula 🟧 · Galaxy 🟥 · Redshift 🟫 · No signal ⬛. The image version is rendered by Next.js (`next/og`, route `/og/[date]/[player]`) at 1200 × 630 on `sky-000`: seven tier dots on a horizontal spectrum, the distance in `num-xl`, and the wordmark in `display-lg`.
