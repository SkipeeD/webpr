# TierBadge

Shows which rarity tier an answer landed in: a coloured dot, the tier name and optionally the points.

## Rules
- Always dot (tier colour) + name. Add the Lucide tier icon in the reveal and on recap cards (Orbit `moon`, Solar system `orbit`, Interstellar `star`, Nebula `cloud`, Galaxy `sparkles`, Redshift `scan`).
- Text is always `ink` on `sky-200`; the tier colour is only the dot (and the icon). Tier colours as text would fail contrast for Redshift.
- Sizes: `sm` (rows, 24px tall) and `lg` (reveal, 40px tall, with icon and points in `num-lg`).
- The **Redshift** badge gets a 1px `tier-redshift` outline: it is the namesake moment.

## React
```tsx
<TierBadge tier="nebula" points={65} size="sm" />
```
Tier ids: `orbit | solar | interstellar | nebula | galaxy | redshift`. The consumer passes the tier from the server response, never computing it on the client.

Next.js: a Server Component by default (no state). Wrap it in a client component only when it needs a click handler.
