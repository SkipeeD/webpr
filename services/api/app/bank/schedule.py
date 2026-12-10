"""Choose which prompt variants make up a day. Pure: the caller supplies history and randomness."""

import random
from collections.abc import Iterable
from datetime import date, timedelta

from app.bank.templates import Group, Variant

# The daily mix: 4 science and space prompts, 3 general.
DAY_MIX: dict[Group, int] = {"science": 4, "general": 3}
# A variant ("Name a moon of Saturn") doesn't repeat within this many days.
VARIANT_COOLDOWN = timedelta(days=30)
# Variants of one template ("moon of Saturn", "moon of Jupiter") are at least this far apart.
TEMPLATE_GAP = timedelta(days=3)


class NotEnoughPrompts(Exception):
    """The bank has too few eligible variants for a group on this day."""


def is_eligible(
    variant: Variant,
    day: date,
    last_used_variant: dict[str, date],
    last_used_template: dict[str, date],
) -> bool:
    used = last_used_variant.get(variant.variant_id)
    if used is not None and day - used < VARIANT_COOLDOWN:
        return False
    used_base = last_used_template.get(variant.base_id)
    return used_base is None or day - used_base >= TEMPLATE_GAP


def candidates(
    bank: Iterable[Variant],
    group: Group,
    day: date,
    last_used_variant: dict[str, date],
    last_used_template: dict[str, date],
    exclude: set[str],
    rng: random.Random,
) -> list[Variant]:
    """Eligible variants of a group, shuffled, with at most one variant per template.

    `exclude` holds variant ids already rejected for this day (too few answers, query failed).
    The caller takes them in order and falls through to the next when one fails to build.
    """
    pool = [
        v
        for v in bank
        if v.group == group
        and v.variant_id not in exclude
        and is_eligible(v, day, last_used_variant, last_used_template)
    ]
    rng.shuffle(pool)
    seen_bases: set[str] = set()
    picked: list[Variant] = []
    for v in pool:
        if v.base_id not in seen_bases:
            seen_bases.add(v.base_id)
            picked.append(v)
    return picked
