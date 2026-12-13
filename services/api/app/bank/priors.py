"""Simulated-respondent priors (ADR 0003, 2-scoring.md "Building the prior").

Ask the model for imagined players' first answers, match them with the game's own matcher, and
blend the counts with the Wikidata prior.
"""

from collections import Counter
from collections.abc import Mapping
from dataclasses import dataclass

from app.matching import match

# Each call asks for this many imagined players, with a different crowd each time.
PER_CALL = 50
CROWDS = (
    "a mix of ages from teenagers to retirees",
    "mostly students and young adults",
    "mostly working adults aged 30 to 60",
    "a mix of people who rarely play trivia",
)
# Strength of the Wikidata prior in the blend, in simulated players.
ALPHA = 20.0


def question(prompt_text: str, crowd: str, n: int = PER_CALL) -> str:
    return (
        f"Imagine {n} different ordinary English-speaking people from around the world, "
        f"{crowd}, playing a quick trivia game. Each one, alone and without help, gives the "
        f"first answer that comes to mind within a few seconds.\n\n"
        f"Prompt: {prompt_text}\n\n"
        f"Return exactly {n} answers, one per person, as each would type it. Repeat answers "
        f"as often as people would really repeat them. No explanations."
    )


@dataclass(frozen=True)
class Tally:
    counts: Counter[int]  # answer id -> simulated players who gave it
    unmatched: Counter[str]  # normalised text -> count, for review
    total: int  # all simulated answers, matched or not


def tally(answers: list[str], aliases: Mapping[str, int]) -> Tally:
    counts: Counter[int] = Counter()
    unmatched: Counter[str] = Counter()
    for text in answers:
        found = match(text, aliases)
        if found.answer_id is not None:
            counts[found.answer_id] += 1
        elif found.key:
            unmatched[found.key] += 1
    return Tally(counts=counts, unmatched=unmatched, total=len(answers))


def blend(
    wiki: Mapping[int, float], counts: Mapping[int, int], alpha: float = ALPHA
) -> dict[int, float]:
    """p = (c + α·wiki) / (C + α). Sums to 1 when the Wikidata prior does."""
    matched = sum(counts.get(i, 0) for i in wiki)
    return {
        i: (counts.get(i, 0) + alpha * w) / (matched + alpha) for i, w in wiki.items()
    }
