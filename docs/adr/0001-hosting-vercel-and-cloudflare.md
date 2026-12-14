# 0001. Host on Vercel and Cloudflare instead of a single VM

- Date: 2026-12-10
- Status: accepted

## Context

`1-engineering.md` describes one VM running docker compose behind Caddy: the Next.js server, FastAPI (`api`, `ai`), an arq `worker` for background jobs, Postgres and Redis. Real-time multiplayer was planned as FastAPI WebSockets fanned out through Redis pub/sub.

What we actually built differs:

- `vercel.json` deploys `apps/web` (Next.js) and `services/api` (FastAPI) as Vercel services, with `/api/*` rewritten to the API.
- Multiplayer rooms run on Cloudflare Workers with a Durable Object per room (`apps/rooms`, `wrangler.jsonc`). The browser connects to `/rooms/{code}/ws` there, not to FastAPI.
- There is no always-on process, so arq has nowhere to run.

We are three people with no ops budget, and we want free hosting, no servers to patch and automatic TLS.

## Decision

- **Web and API on Vercel.** Next.js and FastAPI run as Vercel services from one repo. FastAPI runs as serverless functions: no in-memory state between requests, no background threads, and every request must finish within the function time limit.
- **Real-time on Cloudflare.** Each multiplayer room is one Durable Object, which holds the room state and the WebSockets. FastAPI no longer serves `/ws`, and Redis pub/sub is not needed for rooms.
- **Scheduled jobs over HTTP.** cron-job.org calls protected FastAPI endpoints (`/api/internal/cron/...`) on a schedule, in place of arq. The calls:
  - authenticate with a shared secret in a request header (`API_CRON_SECRET`);
  - are idempotent, with their progress stored in the database, so retries and double calls are harmless;
  - do one bounded step per call and return well within the cron-job.org request timeout and the Vercel function limit. Long work, such as building priors for a day, is split across several calls.
- **Days are prepared ahead.** The nightly job keeps at least 7 days scheduled in advance, so one failed run never leaves a day without prompts. A second job at 23:00 Romanian time checks that tomorrow has 7 approved prompts and returns a non-2xx status otherwise, which makes cron-job.org email us.
- `infra/compose.dev.yml` stays for local development: it gives us Postgres with pgvector, matching production (see ADR 0002).

## Alternatives

- **Single VM with docker compose (the original plan).** Full control and a real worker process, but we would own patching, backups, TLS and uptime, and a free VM is small. Rejected for now.
- **Vercel Cron instead of cron-job.org.** Built in and sends its own secret header, but the free plan limits how often jobs can run. Our step-per-call design needs several calls in the nightly window. cron-job.org is free at that frequency and emails us on failure.
- **FastAPI WebSockets for rooms.** Serverless functions can't hold long-lived WebSocket connections, so this would require a separate always-on server. Durable Objects give each room one consistent place for its state.

## Consequences

- No long-running background work. Anything slow, such as Wikidata queries, pageviews or LLM calls, must be broken into resumable steps that are triggered by cron.
- The `worker/` service and the `arq` dependency have no role in production. Settlement and prior building become cron endpoints in `services/api`.
- Room logic lives in TypeScript (`apps/rooms`), not Python. Shared rules, such as tiers and scoring for multiplayer rounds, must come from the API or be kept in sync deliberately.
- Cold starts on Vercel and on the database (ADR 0002) add latency to the first request after a quiet period. A cron ping shortly before 00:00 Romanian time warms both up.
- `1-engineering.md` must be updated to match: the decisions table, repository layout, real-time, background jobs, infrastructure and CI/CD sections.
