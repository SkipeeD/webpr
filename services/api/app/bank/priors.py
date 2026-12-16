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
    # The model's own first guess for "name a US state" is California, Texas, New York, Florida,
    # every time, which makes all the other states look one in a thousand. Real people are far
    # more scattered: they name the place they live in, visited, or saw on the news. The prompt
    # gives each imagined person a life of their own, so the answers spread as they really do.
    return (
        f"Imagine {n} different ordinary English-speaking people from around the world, "
        f"{crowd}, playing a quick trivia game. Each one has a different background: a "
        f"different country or region, home town, job, hobbies, and things they happened to "
        f"read, watch or visit lately. Each one, alone and without help, types the first answer "
        f"that comes to mind within a few seconds. It is whatever is closest to them or came to "
        f"mind most easily, not necessarily the most famous or the best answer: most people "
        f"name something familiar from their own life, and plenty give a second-tier answer.\n\n"
        f"Prompt: {prompt_text}\n\n"
        f"Return exactly {n} answers, one per person, as each would type it. Very obvious "
        f"answers are shared by many people, so repeat them as often as people really would, "
        f"but do not give the same few answers to everyone. No explanations."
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
