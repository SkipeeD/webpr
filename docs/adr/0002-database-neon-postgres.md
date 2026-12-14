# 0002. Neon Postgres as the database, Redis deferred

- Date: 2026-12-10
- Status: accepted

## Context

The API runs as Vercel serverless functions (ADR 0001). The data model in `1-engineering.md` needs:

- relational game data (days, prompts, answers, aliases, submissions, streaks);
- vector search with pgvector, for answer embeddings;
- live answer counts, a daily leaderboard and per-run deadlines, which were planned for Redis.

The database must be free while we build and test, must work with short-lived serverless connections, and must handle a traffic spike at 00:00 Romanian time followed by long quiet periods. We already use SQLAlchemy 2 (async) with asyncpg and Alembic, and local development runs `pgvector/pgvector:pg16`.

## Decision

**Postgres: Neon, free tier.**

- One Neon project in Frankfurt (`aws-eu-central-1`), with Postgres 18 (Neon's default; local docker compose still runs 16, so bump it to match) and the `vector` extension enabled (`CREATE EXTENSION vector;` in the first migration).
- Two connection strings:
  - `API_DATABASE_URL`: the **pooled** endpoint (host contains `-pooler`), used by the API at runtime;
  - `API_DATABASE_URL_DIRECT`: the direct endpoint, used only by Alembic. (Neon's console calls these `DATABASE_URL_POOLED` and `DATABASE_URL`; we rename them to follow the `API_` prefix rule in `3-conventions.md`.)
- asyncpg behind Neon's PgBouncer (transaction mode) must not cache prepared statements. Create the engine with `connect_args={"statement_cache_size": 0}`.
- Migrations run from CI or by hand against `API_DATABASE_URL_DIRECT`, never when the app starts: parallel serverless instances would race each other.
- Neon branches give each PR, or a risky migration, its own copy of the database.
- Vercel functions run in `fra1` (Frankfurt), the same region as the database: every query pays the round trip between them, and the default `iad1` would add about 90 ms per query. The two must always move together.

**Redis: not used for now.** Postgres takes over its planned jobs:

| Planned in Redis | Now in Postgres |
| --- | --- |
| `day:{date}:prompt:{id}:counts` and `:total` | `answer_counts` table, updated with `INSERT … ON CONFLICT DO UPDATE SET count = count + 1` in the same transaction as the submission |
| `run:{user}:{date}` (current target, deadline) | `runs` table with `current_position` and `deadline_at` (server time) |
| `lb:{date}:global` | indexed query over `submissions` for the day |
| `room:{code}` and pub/sub | Cloudflare Durable Objects (ADR 0001) |
| `rl:…` rate limits | none at first. Add when needed. |

We will add **Upstash Redis** (serverless, has a free tier) when one of these becomes true: rate limiting is needed, leaderboard queries get slow, or counter updates cause lock contention at 00:00 Romanian time.

## Alternatives

- **Supabase (free).** Postgres with pgvector and pooling, but free projects pause after a week without activity, which hurts during gaps in development. It also bundles auth, storage and auto-generated APIs that we don't use, because FastAPI owns those.
- **Vercel Postgres.** Now provided by Neon through the Vercel marketplace, so it's the same choice. We may connect Neon through that integration to set the environment variables automatically.
- **Cloudflare D1.** SQLite: no pgvector, and a different dialect from our SQLAlchemy and Alembic setup.
- **Self-hosted Postgres on a free VM.** Free, but we would own backups, upgrades and uptime, which ADR 0001 moves away from.
- **Upstash Redis from day one.** Its free tier limits commands per month. At about 4 to 5 commands per answer it would run out at a few hundred daily players, and Postgres handles our current load on its own.

## Consequences

- The free tier has limited storage (about 0.5 GB per project at the time of writing) and limited monthly compute time. That is plenty for game data. Embeddings are the largest table, so store one per answer, never per submission. Check usage monthly, and check the current limits on Neon's pricing page before relying on them.
- Neon scales to zero when idle. The first query afterwards takes a few hundred ms extra, so a cron ping to `/api/health` (which touches the database) at 23:58 Romanian time warms it up before the daily rush.
- Scoring reads live counts from Postgres. Under heavy concurrent answering on one prompt, the row updates on `answer_counts` can contend. If that shows up in load tests (`tools/sim`), it is the first trigger for adding Redis.
- `services/api/requirements.txt` drops `arq`, `redis` and `hiredis` until Redis comes back.
- `services/api/.env.example` lists `API_DATABASE_URL` and `API_DATABASE_URL_DIRECT` (and `API_CRON_SECRET` once the cron endpoints exist).
- `1-engineering.md` must be updated: the "Hot state" and "Background jobs" rows, the Redis keys section (replaced by the table above) and the data model (new `runs` and `answer_counts` tables).
