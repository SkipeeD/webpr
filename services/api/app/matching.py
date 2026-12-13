"""Matching typed answers: 2-scoring.md, steps 1 to 3 (normalise, alias lookup, typo tolerance).

Embedding search (step 4) and moderation come later; for now anything unmatched is a miss.
"""

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Literal

from rapidfuzz.distance import DamerauLevenshtein

from app.normalise import normalise

MatchKind = Literal["exact", "word", "typo", "ambiguous", "none", "empty"]

# A whole word of one answer counts as that answer ("Einstein"), from this length up.
MIN_WORD = 4
# Suggestions ("did you mean …?") reach one edit further than automatic typo matching, and
# complete a unique start of an answer from this length up.
MIN_PREFIX = 4


@dataclass(frozen=True)
class Match:
    answer_id: int | None
    kind: MatchKind
    key: str


def max_typos(length: int) -> int:
    """≤1 edit for 4–7 characters, ≤2 for 8+, none under 4."""
    if length < 4:
        return 0
    if length < 8:
        return 1
    return 2


def match(typed: str, aliases: Mapping[str, int]) -> Match:
    """Match a typed answer against one prompt's aliases (normalised alias -> answer id)."""
    key = normalise(typed)
    if not key:
        return Match(None, "empty", key)

    exact = aliases.get(key)
    if exact is not None:
        return Match(exact, "exact", key)

    # A surname or other single word that belongs to exactly one answer: "Einstein".
    if len(key) >= MIN_WORD and " " not in key:
        owners = {i for alias, i in aliases.items() if key in alias.split()}
        if len(owners) == 1:
            return Match(next(iter(owners)), "word", key)

    limit = max_typos(len(key))
    if limit == 0:
        return Match(None, "none", key)

    best: dict[int, int] = {}
    for alias, answer_id in aliases.items():
        if abs(len(alias) - len(key)) > limit:
            continue
        distance = DamerauLevenshtein.distance(key, alias, score_cutoff=limit)
        if distance <= limit:
            best[answer_id] = min(distance, best.get(answer_id, distance))

    if len(best) == 1:
        return Match(next(iter(best)), "typo", key)
    if len(best) > 1:
        # Austria / Australia: two valid answers in range, so never guess.
        return Match(None, "ambiguous", key)
    return Match(None, "none", key)


def suggest(typed: str, aliases: Mapping[str, int]) -> int | None:
    """One answer the player was probably going for, to offer as "did you mean …?".

    Only for input that didn't match: a unique start of an answer ("encel" -> Enceladus), or one
    answer just past the typo limit. Never more than one, so it can't list answers.
    """
    key = normalise(typed)
    if len(key) < MIN_PREFIX:
        return None
    starts = {i for alias, i in aliases.items() if alias.startswith(key)}
    if len(starts) == 1:
        return next(iter(starts))
    if starts:
        return None
    limit = max_typos(len(key)) + 1
    near = {
        i
        for alias, i in aliases.items()
        if abs(len(alias) - len(key)) <= limit
        and DamerauLevenshtein.distance(key, alias, score_cutoff=limit) <= limit
    }
    return next(iter(near)) if len(near) == 1 else None
