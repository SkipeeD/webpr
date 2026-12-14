# Team conventions

How three people keep one codebase coherent.

## Git and pull requests

- `main` is protected and always deployable. Work happens on short branches: `feat/answer-matching`, `fix/timer-grace`, `chore/ci-cache`.
- Commits follow Conventional Commits: `feat(api): lock score at submission`, `fix(web): timer drift on tab switch`.
- Every PR needs **one approving review**, from the area owner when possible, and green CI.
- Keep PRs under about 400 changed lines. Split bigger work behind a feature flag.
- Squash-merge. The PR title becomes the commit message.

## Contract first

1. Change the Pydantic schema and the endpoint in `services/api`.
2. Regenerate the client: `yarn api-client` (OpenAPI → `packages/api-client`).
3. Use the new types in the web app. Never hand-write request or response types on the frontend.

WebSocket messages follow the same rule: Pydantic on the server, a matching Zod schema in `apps/web/src/ws/schemas.ts`, and both reviewed in the same PR.

## Naming

| Thing | Convention | Example |
| --- | --- | --- |
| Python modules / functions | snake_case | `score_submission()` |
| Python classes, Pydantic models | PascalCase | `SubmissionResult` |
| TS components | PascalCase file and export | `TierBadge.tsx` |
| Next.js route folders | kebab-case, groups in parentheses | `app/(game)/star-log/page.tsx` |
| TS hooks | `use` prefix | `useRun()` |
| DB tables | plural snake_case | `answer_aliases` |
| Redis keys | colon-separated, see *Tech stack* | `day:2026-12-01:prompt:3:counts` |
| Env vars | SCREAMING_SNAKE, service prefix | `API_DATABASE_URL`, `AI_LLM_PROVIDER` |
| Domain words | the game vocabulary from the brand book in UI copy; plain words in code | UI says "target", code says `prompt` |

## Code style

- Python: ruff (lint + format) and mypy in strict mode for `common-py`. Type hints everywhere.
- TypeScript: strict mode, ESLint + Prettier, no `any` without a comment explaining it.
- UI: tokens only (Tailwind classes mapped to CSS variables). A raw hex value in a PR is a review blocker.
- Next.js: components are Server Components unless they need state, effects or browser APIs. Put `'use client'` on the smallest leaf that needs it, never on a layout or page. No `fetch` to FastAPI from `useEffect` when a server component or TanStack Query can do it.
- Server-only modules (anything reading `API_INTERNAL_URL` or cookies) import `server-only`, so they can't leak into client bundles. Only `NEXT_PUBLIC_*` variables are allowed in client code.
- JavaScript dependencies are added only with Yarn (`yarn workspace web add <pkg>`), and `yarn.lock` changes are committed in the same PR. A `package-lock.json` or `pnpm-lock.yaml` in a PR is a review blocker.
- No secrets in the repo. Each service has an `.env.example` listing every variable with a safe dummy value.

## Testing minimums

- Scoring, tier thresholds, matching and the Dirichlet blend: unit tests with fixed fixtures (these are the game's rules).
- Every API endpoint: at least one happy-path and one rejection test.
- Web: component tests for TierBadge, AnswerInput, TimerRing. One Playwright test plays a full 7-target run against the compose stack.
- Any bug fix starts with a failing test.

## Definition of done

- Code merged, CI green, deployed to prod.
- UI matches this design system (tokens, components, copy vocabulary), works with keyboard only, and respects reduced motion.
- New config documented in `.env.example`. New decisions documented as an ADR.
- Metrics or logs exist for anything that can fail at 00:00 Romanian time.

## Decisions (ADRs)

Anything that changes the stack, the data model or the scoring rules gets a short file in `docs/adr/NNNN-title.md` with four headings: Context, Decision, Alternatives, Consequences. Number them in order and never delete one; supersede it instead.

## Changing this design system

This system is the source of truth for design and stack. To change it:
1. Propose the change in the team chat or as a comment on the system.
2. Update the system: tokens, section or component.
3. In the same PR, re-copy `tokens.css` into the web app and update anything that used the old value.
