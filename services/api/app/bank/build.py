"""Turn a template's Wikidata items into the answers stored for a prompt.

Pure functions, no I/O: the seed script and the nightly cron both call them.
"""

import math
import re
from dataclasses import dataclass, field

from app.bank.wikidata import WikidataItem
from app.normalise import normalise

# p ∝ sitelinks^α. Sitelinks (how many Wikipedias have an article) track how well known
# something is; the exponent sharpens that, so famous answers take most of the share, the way
# real players' answers do. A first stand-in for the full prior in 2-scoring.md (LLM respondents
# + pageviews + regression), to be tuned with the simulator.
#
# One α for every prompt was too flat on long lists: with 395 astronauts, Neil Armstrong got
# 7%, so even the most obvious answer scored Interstellar. Real crowds pile onto the obvious
# answer, so α is chosen per prompt to give the best-known answer TOP_SHARE, within bounds.
ALPHA_MIN = 2.0
ALPHA_MAX = 8.0
TOP_SHARE = 0.30
# Aliases shorter than this are dropped: one letter ("H", "U") matches too much by accident.
MIN_ALIAS_LENGTH = 2

# Legal-form words that Wikidata keeps in company names ("Audi AG", "Ford Motor Company").
# Removed from the end (or the Swedish "AB" from the start) for display; the full name stays an
# alias, so either spelling matches.
_LEGAL_SUFFIX = re.compile(
    r"[\s,]+(?:motor company|motor corporation|motor co\.?|ag|gmbh|s\.?p\.?a\.?|s\.?a\.?|"
    r"inc\.?|ltd\.?|limited|plc|n\.?v\.?|se|corporation|corp\.?|company|co\.?|"
    r"holdings?)$",
    re.IGNORECASE,
)
_LEGAL_PREFIX = re.compile(r"^AB\s+")


def display_name(label: str) -> str:
    """ "Audi AG" -> "Audi", "Ford Motor Company" -> "Ford", "AB Volvo" -> "Volvo"."""
    name = _LEGAL_PREFIX.sub("", label.strip())
    while True:
        shorter = _LEGAL_SUFFIX.sub("", name).strip()
        if shorter == name or not shorter:
            return name
        name = shorter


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
    short: dict[
        str, set[str]
    ] = {}  # per answer: extra aliases exempt from the length rule
    for item in sorted(items, key=lambda i: -i.sitelinks):
        name = display_name(item.label)
        key = normalise(name)
        if len(key) < MIN_ALIAS_LENGTH or key in by_key:
            continue
        by_key[key] = BuiltAnswer(
            canonical=name, qid=item.qid, sitelinks=item.sitelinks
        )
        short[key] = {normalise(a) for a in item.extra_aliases} - {""}
        raw_aliases[key] = (
            {key, normalise(item.label)}
            | {normalise(a) for a in item.alt_labels}
            | short[key]
        )

    owners: dict[str, set[str]] = {}
    for key, aliases in raw_aliases.items():
        for alias in aliases:
            owners.setdefault(alias, set()).add(key)

    for key, answer in by_key.items():
        answer.aliases = {
            alias
            for alias in raw_aliases[key]
            if (len(alias) >= MIN_ALIAS_LENGTH or alias in short[key])
            # Shared aliases are ambiguous, except an answer's own name, which it always keeps.
            and (owners[alias] == {key} or alias == key)
        }

    answers = list(by_key.values())
    for answer, p in zip(answers, priors([a.sitelinks for a in answers]), strict=True):
        answer.prior_p = p
    return sorted(answers, key=lambda a: -a.prior_p)


def shares(sitelinks: list[int], alpha: float) -> list[float]:
    top = max(sitelinks, default=0)
    if top <= 0:
        return [0.0] * len(sitelinks)
    # Scaled by the largest first, so a high α can't overflow.
    weights = [math.pow(s / top, alpha) if s > 0 else 0.0 for s in sitelinks]
    total = sum(weights)
    return [w / total for w in weights]


def priors(sitelinks: list[int]) -> list[float]:
    """Shares ∝ sitelinks^α, with α between ALPHA_MIN and ALPHA_MAX chosen so the best-known
    answer gets TOP_SHARE. Short lists already reach it at ALPHA_MIN and keep that."""
    low, high = ALPHA_MIN, ALPHA_MAX
    if max(shares(sitelinks, low), default=0) >= TOP_SHARE:
        return shares(sitelinks, low)
    if max(shares(sitelinks, high), default=0) <= TOP_SHARE:
        return shares(sitelinks, high)
    for _ in range(40):
        mid = (low + high) / 2
        if max(shares(sitelinks, mid)) < TOP_SHARE:
            low = mid
        else:
            high = mid
    return shares(sitelinks, high)
