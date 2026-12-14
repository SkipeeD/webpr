# webpr

## Scheduled jobs (cron-job.org)

Surveys are built by two HTTP jobs (`services/api/app/cron.py`, ADR 0001).

1. In Vercel, set these for the API service, then deploy: `API_CRON_SECRET` (generate with
   `python3 -c "import secrets; print(secrets.token_urlsafe(48))"`), `API_WIKIMEDIA_CONTACT`,
   `API_LLM_KEY` and `API_LLM_MODEL`.
2. On cron-job.org, create both jobs with the time zone `Europe/Bucharest`, request method
   `POST`, the header `Authorization: Bearer <API_CRON_SECRET>` and failure e-mails on.

| Job | URL | Schedule | Crontab |
| --- | --- | --- | --- |
| Build surveys | `https://redshiftgame.vercel.app/api/internal/cron/step` | every 2 minutes, 01:00 to 03:58 | `*/2 1-3 * * *` |
| Check surveys | `https://redshiftgame.vercel.app/api/internal/cron/check` | daily, 23:00 | `0 23 * * *` |

Each "build" call adds one prompt, or samples one prompt's AI priors, keeping today and the next
7 days ready. A normal night needs about 14 calls; the rest answer "nothing to do". The check
fails (503) when today's or either of the next two surveys isn't ready.

New days are approved automatically, like `python -m app.seed --approve`.
