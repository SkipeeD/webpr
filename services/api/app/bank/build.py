"""Turn a template's Wikidata items into the answers stored for a prompt.

Pure functions, no I/O: the seed script and the nightly cron both call them.
"""

import math
from dataclasses import dataclass, field

from app.bank.wikidata import WikidataItem
from app.normalise import normalise

# p ∝ sitelinks^ALPHA. Sitelinks (how many Wikipedias have an article) track how well known
# something is; the exponent sharpens that, so famous answers take most of the share, the way
# real players' answers do. A first stand-in for the full prior in 2-scoring.md (LLM respondents
# + pageviews + regression), to be tuned with the simulator.
ALPHA = 2.0
# Aliases shorter than this are dropped: one letter ("H", "U") matches too much by accident.
MIN_ALIAS_LENGTH = 2


@dataclass
class BuiltAnswer:
    canonical: str
    qid: str
    sitelinks: int
    prior_p: float = 0.0
    aliases: set[str] = field(default_factory=set)


def build_answers(items: list[WikidataItem]) -> list[BuiltAnswer]:
    """Deduplicate, attach aliases and compute priors. Sorted by prior, highest first.

    - Items whose labels normalise to the same text are merged, keeping the better-known one.
    - An alias that two answers share is dropped from both: it can't tell them apart.
    """
    by_key: dict[str, BuiltAnswer] = {}
    raw_aliases: dict[str, set[str]] = {}
    for item in sorted(items, key=lambda i: -i.sitelinks):
        key = normalise(item.label)
        if len(key) < MIN_ALIAS_LENGTH or key in by_key:
            continue
        by_key[key] = BuiltAnswer(canonical=item.label, qid=item.qid, sitelinks=item.sitelinks)
        raw_aliases[key] = {key} | {normalise(a) for a in item.alt_labels}

    owners: dict[str, set[str]] = {}
    for key, aliases in raw_aliases.items():
        for alias in aliases:
            owners.setdefault(alias, set()).add(key)

    for key, answer in by_key.items():
        answer.aliases = {
            alias
            for alias in raw_aliases[key]
            if len(alias) >= MIN_ALIAS_LENGTH
            # Shared aliases are ambiguous, except an answer's own name, which it always keeps.
            and (owners[alias] == {key} or alias == key)
        }

    answers = list(by_key.values())
    weights = [math.pow(a.sitelinks, ALPHA) for a in answers]
    total = sum(weights)
    for answer, weight in zip(answers, weights, strict=True):
        answer.prior_p = weight / total if total else 0.0
    return sorted(answers, key=lambda a: -a.prior_p)
