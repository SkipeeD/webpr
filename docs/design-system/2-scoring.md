# Game & scoring rules

The rules the server enforces. The scoring math lives in `packages/common-py/scoring.py` and nowhere else. The client only displays what the server returns.

## The daily survey

- One survey per Romanian day (`Europe/Bucharest`), the same 7 targets for everyone, released at 00:00 Romanian time (22:00 UTC in winter, 21:00 UTC in summer).
- One scored run per player per day. Guests can play. Signing in keeps the streak across devices.
- Each target shows only when the player asks for it (`/runs/today/next`), and its timer starts on the server at that moment: **25 seconds**, plus 750ms grace for network delay.
- One scored answer per target. An answer that matches nothing doesn't count yet: the player sees "Didn't land" (maybe with one "Did you mean …?": the unique answer they started to type, or one just past the typo limit with the same first letter) and can try again until the timer ends. A match that had to be worked out (a typo, a surname or part of a name) does the same: "Did you mean …?" with that answer, and it counts once the player sends it. The final answer counts it without asking. When time runs out, whatever is typed is sent as the final answer; empty, unmatched or late is a miss.

## Tiers and points (Krillion-style fixed values)

| Tier | Share of answers (p̂) | Points | Survey distance added |
| --- | --- | --- | --- |
| Orbit | ≥ 20% | 10 | 200 million ly |
| Solar system | 8% to 20% | 25 | 500 million ly |
| Interstellar | 3% to 8% | 45 | 900 million ly |
| Nebula | 1% to 3% | 65 | 1.3 billion ly |
| Galaxy | 0.25% to 1% | 85 | 1.7 billion ly |
| Redshift | < 0.25% | 100 | 2.0 billion ly |
| No signal (wrong / late) | n/a | 0 | 0 |

- **1 point = 20 million light-years.** A perfect day is 7 × 100 = 700 points = 14.0 billion ly. The recap calls that "the edge of the observable universe".
- Thresholds live in config (`SCORING_THRESHOLDS`), not code. Tune them with the simulator so that on a typical prompt every tier gets *some* answers.
- **A floor under the share.** No valid answer counts as rarer than half an even share (0.5 ÷ the number of valid answers). The estimates pile onto the few obvious answers, so without it nearly the whole tail of a list of 50 came out Redshift. With it a tail answer is Nebula on a short list, Galaxy on a longer one, and Redshift needs a list of more than 200 answers. The common answers keep the share they had. The floor lives in `scoring.py` (`SHARE_FLOOR_OF_EVEN`).
- **Scores lock at submission time.** The player sees their tier immediately and it never changes afterwards, even if the answer later becomes more popular. The recap shows the final distribution next to it.

## Estimating rarity (p̂)

Each valid answer *i* to a prompt has a prior probability `pᵢ` (the AI estimate). Live counts `nᵢ` out of `N` total accepted answers are blended in with a Dirichlet prior of strength `k`:

```
p̂ᵢ = (nᵢ + k · pᵢ) / (N + k)
```

- `k` is "how many virtual players the prior is worth". Default `k = 50`, tuned with the simulator.
- Early in the day p̂ ≈ the prior. After a few hundred answers, live data dominates.

**Building the prior `pᵢ`** (ai service, before the day goes live):
1. **LLM simulated respondents:** ask the model for 200 independent answers to the prompt (high temperature, short persona hints) and count them. This is better calibrated than asking for probabilities directly.
2. **External signals:** Wikipedia pageviews (log, last 12 months) and Wikidata sitelink count (log).
3. **Combine** with a regression fitted on our survey data. Features: LLM share, log pageviews, log sitelinks. The output is normalised so the shares sum to 1 per prompt.
4. Valid answers that nothing above mentions get a small floor share, so they can still score Redshift.

**Answers outside the valid set:** if moderation accepts one, it is added to the valid set with the floor prior, and the player is scored with p̂ at the moment of acceptance.

## Matching typed answers

In order, stopping at the first confident match:
1. **Normalise:** casefold, strip accents (`unidecode`), punctuation, leading articles ("the", "a"), extra spaces.
2. **Exact alias lookup** in `answer_aliases`. Aliases come from Wikidata labels and aliases (English and Romanian) plus editor additions.
2b. **Spacing and partial names:** the same letters spaced differently ("spiderman"), or several words from the start or end of exactly one answer ("da Vinci"). One slip in a single word of 6+ characters, same first letter, also counts if only one answer has it ("Shakespear").
3. **Single word:** a whole word (4+ characters) that belongs to exactly one answer counts as it ("Einstein" → Albert Einstein); a word shared by two answers (Curie) doesn't.
4. **Typo tolerance:** Damerau-Levenshtein distance ≤ 1 for 4–7 characters, ≤ 2 for 8+, none under 4. **If two valid answers are both within range (Austria / Australia), do not auto-match.**
5. **Embedding nearest neighbour:** cosine similarity ≥ 0.92 *and* a clear margin over the runner-up, otherwise the answer goes to moderation.
6. Nothing matched → `pending` if it looks like a plausible answer (AI moderation hint), otherwise `miss`.

Pending answers show as "Unconfirmed object", score 0 until decided, and notify the player when resolved.

## Moderation

- The queue groups identical normalised submissions, so one decision resolves everyone who typed it.
- The AI suggests accept or reject with a confidence and a one-line reason. A human always makes the decision.
- Accepting creates the answer (or an alias of an existing one) for future days too.

## Prompt generation

1. The LLM proposes a prompt and its full valid-answer set.
2. Where a Wikidata SPARQL query can produce the answer set (countries, elements, capitals…), the query result replaces the LLM's list, and the LLM's list is kept only as a diff for the editor.
3. An editor reviews, edits and approves. Nothing publishes without a human.

## Difficulty flags (shown in admin after settlement)

| Flag | Condition |
| --- | --- |
| Too obvious | top answer share > 40%, or normalised entropy < 0.35 |
| Too obscure | miss rate > 35%, or median answer time > 18s |
| Too small | fewer than 12 valid answers seen |
| Healthy | everything else |

## Anti-cheat

- The server owns every clock, every validation and every score. The client never receives a prompt's valid set or its live distribution before answering.
- One submission per `(user, prompt)`, enforced by a database unique constraint.
- Rate limits per IP and per user on run and answer routes.
- Outlier review: accounts that score Redshift on most targets with very short answer times get flagged in admin. Never auto-ban.

## Streaks

- A night counts when all 7 targets are answered (misses included) before the day settles.
- One cloudy night (streak freeze) is earned per 7-night streak, with at most 2 held. It is spent automatically on a missed day.
