"""Rarity estimate, tiers and points: 2-scoring.md, "Tiers and points" and "Estimating rarity"."""

from dataclasses import dataclass

# Strength of the prior, in virtual players.
PRIOR_STRENGTH_K = 50.0

# No valid answer counts as rarer than this fraction of an even share (1 / number of answers).
# The estimates pile onto the few obvious answers and leave the rest a sliver, so on a list of 50
# states Michigan came out at 0.2% and scored Redshift, though people do say it. With the floor,
# a tail answer is Nebula on a short list and Galaxy on a longer one, and Redshift needs a list
# of more than 200 answers, where an obscure one really is that rare.
SHARE_FLOOR_OF_EVEN = 0.5

# Lower bound of p̂ for each tier, most common first. An answer below every bound is Redshift.
SCORING_THRESHOLDS: tuple[tuple[str, float], ...] = (
    ("orbit", 0.20),
    ("solar", 0.08),
    ("interstellar", 0.03),
    ("nebula", 0.01),
    ("galaxy", 0.0025),
)
REDSHIFT = "redshift"

POINTS = {
    "orbit": 10,
    "solar": 25,
    "interstellar": 45,
    "nebula": 65,
    "galaxy": 85,
    "redshift": 100,
}

# 1 point = 20 million light-years of survey distance.
LIGHT_YEARS_PER_POINT = 20_000_000


@dataclass(frozen=True)
class Score:
    tier: str
    points: int
    p_hat: float


def p_hat(
    count: int,
    total: int,
    prior: float,
    size: int | None = None,
    k: float = PRIOR_STRENGTH_K,
) -> float:
    """Dirichlet blend of the live share and the prior: (n + k·p) / (N + k).

    `size` is how many valid answers the prompt has; with it, the share is never below the
    floor (SHARE_FLOOR_OF_EVEN of an even share).
    """
    if count < 0 or total < count:
        raise ValueError("count must be between 0 and total")
    share = (count + k * prior) / (total + k)
    if size:
        share = max(share, SHARE_FLOOR_OF_EVEN / size)
    return share


def tier_for(share: float) -> str:
    for tier, lower in SCORING_THRESHOLDS:
        if share >= lower:
            return tier
    return REDSHIFT


def score(count: int, total: int, prior: float, size: int | None = None) -> Score:
    """Score an accepted answer. `count` and `total` exclude the answer being scored."""
    share = p_hat(count, total, prior, size)
    tier = tier_for(share)
    return Score(tier=tier, points=POINTS[tier], p_hat=share)


def light_years(points: int) -> int:
    return points * LIGHT_YEARS_PER_POINT
