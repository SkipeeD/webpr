# 0003. Gemini free tier for simulated-respondent priors

- Date: 2026-12-13
- Status: accepted

## Context

Every answer has a prior `prior_p`: how often we expect players to give it before anyone has played. Early in the day the score is almost entirely the prior (`2-scoring.md`, k = 50), so a bad prior means unfair scores for the first players.

The v1 prior comes from Wikidata sitelinks only (p ∝ sitelinks²). It ranks famous names, not what people actually say: Leonardo da Vinci comes out as the most common physicist. `2-scoring.md` plans to fix this with LLM simulated respondents: ask a model for many independent answers to the prompt and count them.

Constraints: no budget yet; the job runs in the nightly cron (ADR 0001), one short HTTP call per step, inside Vercel's function time limit; days are built 7 days ahead, so nothing is urgent.

## Decision

**Provider: Google Gemini API, free tier.**

- Model `gemini-3.1-flash-lite` (free tier: 15 requests a minute, 500 a day). Tested on 2026-12-13: 1.7 s per call, clean JSON, a believable spread of answers.
- Backup model `gemma-4-31b-it` (30 a minute, 14,400 a day) when the main model answers 429 or 5xx. Free-tier capacity is squeezed first under load: `gemini-3.5-flash-lite` returned 503 in testing.
- Configured by `API_LLM_KEY` and `API_LLM_MODEL`. Without a key the job does nothing and priors stay Wikidata-only. The call lives in one module (`app/llm.py`), so changing provider touches only that file.

**How priors are built.**

1. For each prompt of a day that has not gone live, ask the model 4 times for 50 imagined players' first answers (200 in all), each call with a different mix of ages and backgrounds. About 28 calls a night for 7 prompts.
2. Match every simulated answer with the game's own matcher (`app/matching.py`). Unmatched answers are counted and logged, not added.
3. Blend with the Wikidata prior as a Dirichlet, the same shape as live scoring:
   `p = (cᵢ + α · wikiᵢ) / (C + α)`, where `cᵢ` is the simulated count, `C` the matched total and `α = 20`. Answers nobody simulated keep a small share in proportion to their Wikidata prior, and the result still sums to 1.
4. The Wikidata prior is kept in `answers.wiki_p` and `prompts.priors_sampled` records how many simulated answers were used, so a rerun recomputes from the original prior instead of blending twice.

**What is sent:** only the prompt text. Never player data or anything typed by players. On the free tier Google may use requests to improve its products, which is acceptable for public trivia text and nothing else.

## Alternatives

- **Claude API (Haiku 5.5):** about $4 a month at this volume, no request cap, better calibrated. The natural upgrade once the game has a budget; only `app/llm.py` changes.
- **Gemini 3.8 Flash:** better reasoning, but 20 requests a day and about 50 s per call.
- **RapidAPI LLM listings:** free tiers of 10 requests a month, often unofficial resellers.
- **Wikipedia pageviews only:** no model needed, but still measures fame, not what people type.

## Consequences

- Priors measure "what people say", so polymaths stop topping occupational prompts.
- The free tier can disappear or shrink; when it does, priors fall back to Wikidata-only and the game keeps working.
- Simulated players are not real players. After launch, fit the blend weight (`α`) against real answer counts.
- The same key can later serve moderation of unmatched answers and prompt drafting (`2-scoring.md`), within the daily limit.
