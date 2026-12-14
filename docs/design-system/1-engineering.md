# Tech stack & architecture

The default answer to "which library do we use for X?" lives here. If you want something not on this list, open a short ADR (see *Team conventions*) before adding it.

## Decisions at a glance

| Decision | Choice | Why |
| --- | --- | --- |
| Backend language | **Python 3.12 + FastAPI** for every service | We need Python for AI anyway, and one backend language means one toolchain, one test setup and shared models. FastAPI handles WebSockets natively. |
| Frontend | **Next.js 15 (App Router) + React 19 + TypeScript** | Server-rendered landing, recap, star log and leaderboard pages (fast first paint, shareable links); client components for the live game; built-in share-image generation. |
| Node.js | **Node 20 LTS**: builds and runs the Next.js server (`output: 'standalone'`) | Next is the only Node process in production. All game logic, data and auth stay in FastAPI. |
| Package manager | **Yarn 4** (via Corepack) with workspaces, `nodeLinker: node-modules` | One lockfile for `apps/web` and `packages/api-client`. Never mix in npm or pnpm. |
| Source of truth | **PostgreSQL 16 + pgvector** | Relational game data plus answer embeddings in one database. No separate vector DB. |
| Hot state | **Redis 7** | Live answer counts, timers, leaderboards, pub/sub for WebSockets, rate limits, job queue. |
| Real time | **FastAPI WebSockets + Redis pub/sub** | Multiplayer observatories, live counters. The browser connects to FastAPI directly (Next.js doesn't proxy WebSockets). |
| Background jobs | **arq** (asyncio jobs on Redis) | Day settlement, prior building. Lighter than Celery. |
| Packaging | **Docker + docker compose** | Same stack on every laptop and the server. |
| CI/CD | **GitHub Actions → GHCR → VM** | Build and test on PR, deploy on merge to `main`. |
| Edge | **Caddy** | Automatic TLS, reverse proxy, WebSocket upgrade. |

## Repository layout (monorepo)

```
redshift/
  apps/
    web/                 Next.js app: game, recap, star log, share images + /admin (role-gated)
  services/
    api/                 Game server: auth, days, prompts, submissions, scoring, WebSockets
    ai/                  Matching, rarity priors, prompt generation, moderation hints, difficulty
    worker/              arq jobs: settlement, priors (shares code with api/ and ai/ via a common package)
  packages/
    common-py/           Pydantic models, DB models, scoring math, shared by all services
    api-client/          TypeScript client generated from the api OpenAPI schema
  tools/
    sim/                 Bot simulator, Locust load tests, rarity-model evaluation
  infra/
    compose.dev.yml  compose.prod.yml  Caddyfile  grafana/  prometheus/
  docs/adr/              Architecture decision records
  .github/workflows/
```

## Frontend (apps/web)

| Need | Library |
| --- | --- |
| Framework | Next.js 15 (App Router), React 19, TypeScript (strict) |
| Packages | Yarn 4 workspaces: `yarn install`, `yarn workspace web dev`, `yarn workspace web add <pkg>` |
| Routing | App Router (file-based, under `app/`). Route groups: `(game)`, `(public)`, `(admin)`. |
| Rendering | **Server Components by default**: landing, how-to-play, recap, star log, leaderboards (cached with `revalidate`). **Client Components** (`'use client'`) only where there is state or effects: the run, AnswerInput, TimerRing, reveal, starfield, WebSockets, admin forms. |
| Fonts | `next/font/google` (Instrument Serif, DM Sans, DM Mono, Caveat) exposed as `--font-serif`, `--font-text`, `--font-mono`, `--font-hand` |
| Share images | `next/og` `ImageResponse` in `app/og/[date]/[player]/route.tsx`, 1200 × 630 |
| Server state | TanStack Query in client components; plain `fetch` with `next: { revalidate }` in server components. Both use the generated `api-client` types. |
| Client state | Zustand (game session, settings). No Redux. |
| Styling | Tailwind CSS 4 mapped to this system's CSS variables (see brand book) |
| Accessible primitives | Radix UI (dialog, popover, tooltip, dropdown, tabs) |
| Animation | Motion (`framer-motion`) for UI and the reveal |
| Mascot | Rive (`@rive-app/react-canvas`) |
| Starfield | PixiJS (canvas/WebGL), loaded with `next/dynamic` and `ssr: false`, with a canvas-2D fallback |
| Charts | visx + d3-scale for answer distributions and admin analytics |
| Icons | `lucide-react` |
| Validation | Zod (forms, WebSocket messages) |
| Tests | Vitest + Testing Library (unit), Playwright (end-to-end) |
| Lint / format | ESLint + Prettier |

Performance budget: the game route ships under 200 KB of gzipped client JS before the starfield. PixiJS and Rive load through `next/dynamic` (`ssr: false`); admin code never reaches player routes.

### Next.js and the API

- **Next.js has no database and no game logic.** FastAPI owns data, auth, timers and scoring. The only route handlers in Next are share images (`app/og/…`).
- **Same origin:** in production Caddy sends `/api/*` and `/ws` to FastAPI and everything else to Next, so the session cookie (httpOnly) works everywhere. In dev, `next.config.ts` `rewrites` forward `/api/*` to `http://localhost:8000`.
- **Server Components** call FastAPI over the internal Docker network via `API_INTERNAL_URL`, forwarding the session cookie when the page is personal (recap).
- **Pages that must never be cached:** the run and anything showing today's prompts. Use `export const dynamic = 'force-dynamic'` there. Prompt texts never appear in server-rendered HTML before the player requests that target.
- **Admin** lives under `app/(admin)/admin/…`. `middleware.ts` redirects anyone without the editor or moderator role, and FastAPI checks the role again on every admin endpoint.

## Backend (services/api)

| Need | Library |
| --- | --- |
| Web framework | FastAPI, Uvicorn (Gunicorn with Uvicorn workers in prod) |
| Models / validation | Pydantic v2 |
| Database | SQLAlchemy 2 (async) + asyncpg, Alembic migrations |
| Redis | `redis` (asyncio client) |
| Auth | Guests get a signed device ID (httpOnly cookie). Accounts use Google OAuth via Authlib. Sessions live in Redis. |
| Rate limiting | Redis token bucket middleware |
| Logging | structlog (JSON) |
| Tests | pytest, pytest-asyncio, httpx `AsyncClient`, testcontainers for Postgres/Redis |
| Lint / types | ruff (lint + format), mypy |

## AI service (services/ai)

| Need | Library / source |
| --- | --- |
| Normalisation | `unidecode`, casefold, punctuation and article stripping |
| Typo tolerance | `rapidfuzz` (Damerau-Levenshtein, threshold scales with length) |
| Aliases | Wikidata labels and aliases (`SPARQLWrapper`), stored in `answer_aliases` |
| Embeddings | `sentence-transformers` multilingual MiniLM, vectors in pgvector |
| LLM | One `LLMClient` interface with a provider set by env var. Prompts are versioned files in `services/ai/prompts/`. |
| External signals | Wikimedia Pageviews REST API, Wikidata sitelink counts (via `httpx`) |
| Prior model | scikit-learn regression fitted on survey data; `numpy` / `pandas` |

Every LLM output is cached in Postgres with the model name and prompt version, so priors are reproducible and we don't pay twice.

## Data model (PostgreSQL)

| Table | Holds |
| --- | --- |
| `users` | id, kind (guest / account), display name, created_at |
| `days` | date, number (#142), status (draft / scheduled / live / settled) |
| `prompts` | id, day_id, position 1–7, text, category, source (llm / editor), status |
| `answers` | id, prompt_id, canonical text, embedding (vector), prior_p, wikidata_qid |
| `answer_aliases` | answer_id, alias text (normalised), language |
| `submissions` | user_id, prompt_id, raw text, answer_id (nullable), status (accepted / miss / pending), tier, points, p_at_submit, ms_taken, created_at |
| `answer_counts_daily` | prompt_id, answer_id, count (written at settlement) |
| `moderation_items` | submission_id, ai_suggestion, ai_confidence, decision, moderator_id |
| `streaks` | user_id, current, best, cloudy_nights |
| `friendships` | user_id, friend_id, status |
| `rooms`, `room_players`, `room_rounds` | multiplayer observatories |
| `survey_responses` | survey respondent answers, used to fit and evaluate the prior |
| `llm_cache` | prompt hash, model, prompt version, output |

Unique constraint `(user_id, prompt_id)` on `submissions` is what enforces one scored answer per target.

## Redis keys

| Key | Type | Use |
| --- | --- | --- |
| `day:{date}:prompt:{id}:counts` | hash answer_id → count | live frequency for rarity |
| `day:{date}:prompt:{id}:total` | counter | denominator |
| `run:{user}:{date}` | hash | current target, deadline (server time) |
| `lb:{date}:global` | sorted set | daily leaderboard by points |
| `lb:{date}:team:{user}` | built on read from friendships | survey team board |
| `room:{code}` | hash + pub/sub channel | multiplayer state and fan-out |
| `rl:{ip or user}:{route}` | token bucket | rate limiting |

Redis is never the source of truth. Settlement copies everything that matters into Postgres.

## API surface

REST (JSON, OpenAPI at `/docs`; the TS client is generated from it):

- `GET /days/today`: day number and prompt count (no prompt texts)
- `POST /runs/today/next`: reveals the next target and starts its server timer
- `POST /runs/today/answer`: `{prompt_id, text}` → `{status, tier, points, distance_ly}`
- `GET /days/{date}/recap`: final distributions (only after you played, or after settlement)
- `GET /leaderboards/{date}?scope=global|team`
- `GET /me`, `GET /me/streak`, `POST /friends/{code}`
- Admin (role `editor` / `moderator`): `/admin/prompts` CRUD and schedule, `/admin/generate`, `/admin/moderation` queue and decisions, `/admin/analytics/{date}`

WebSocket `/ws` (Zod schemas on the client, Pydantic on the server). Every message is `{type, payload}`:
- client → server: `room.join`, `room.ready`, `room.answer`
- server → client: `room.state`, `round.start` (with server deadline), `round.reveal`, `round.scores`, `room.closed`

## Request flow: answering a target

```
browser ──POST /runs/today/answer──▶ api
  api: check deadline (server clock + 750ms grace) ─ late? → miss
  api ──normalise + alias + fuzzy──▶ (in-process, common-py)
       unmatched? ──embed + nearest──▶ ai service ─ confident? accept : pending
  api: p̂ = blend(prior, Redis counts)  → tier → points
  api: HINCRBY counts, write submission (Postgres), ZINCRBY leaderboard
  ◀── {status, tier, points, distance_ly}
```

## Day lifecycle (arq jobs)

1. **T-7 days:** editors schedule the day in admin. The prior builder computes `prior_p` for every valid answer.
2. **T-1 hour:** lock check. Fail loudly if a day has fewer than 7 approved prompts.
3. **00:00 Europe/Bucharest:** day goes `live`.
4. **Through the day:** counts accumulate in Redis. Moderation resolves pending answers.
5. **00:05 Europe/Bucharest next day:** settlement. Copy counts to Postgres, finalise streaks, write the difficulty report, set status `settled`.

## Infrastructure

- **Setup:** `corepack enable`, then `yarn install` at the repo root. The root `package.json` declares `"packageManager": "yarn@4.x"` and `"workspaces": ["apps/*", "packages/api-client"]`. Commit `yarn.lock`.
- **Dev:** `docker compose -f infra/compose.dev.yml up` starts api, ai, worker, Postgres and Redis. Run the web app on the host with `yarn workspace web dev` (`next dev`) for the fastest reload.
- **Prod:** one VM running `compose.prod.yml` behind Caddy: the `web` container runs the Next.js standalone server (`node server.js`), and Caddy routes `/api/*` and `/ws` to `api`, the rest to `web`. Postgres has a nightly `pg_dump` to object storage.
- **CI (every PR):** ruff + mypy + pytest per service, `yarn install --immutable`, then ESLint (`next lint`) + tsc + Vitest + `next build` for web, Playwright smoke run against compose. All must pass to merge.
- **CD (merge to `main`):** build images, tag with the git SHA, push to GHCR, SSH deploy, run Alembic migrations, health check.
- **Observability:** Prometheus scrapes `/metrics` on each service. Grafana dashboards live in `infra/grafana/`. Errors go to Sentry (web + services).

## Load and evaluation (tools/sim)

- **Locust** simulates the 00:00 spike: N players starting within 5 minutes, each answering 7 targets with realistic think times. Target: p95 answer latency under 150ms at 10× expected peak.
- **Bot simulator** draws answers from the survey distribution and replays a day three ways: AI prior only, live data only, blended. Metrics: Spearman rank correlation and KL divergence against held-out survey data, plus tier agreement. Results go in `tools/sim/reports/`.

## Ownership

| Person | Owns |
| --- | --- |
| A | api service, scoring, WebSockets, infra and CI/CD |
| B | ai service, rarity model, matching, simulator and evaluation |
| C | web app, this design system, admin tool UI, share cards |

Ownership means "reviews every PR in that area", not "the only one who touches it".
