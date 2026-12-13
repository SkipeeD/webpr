import pytest

from app.scoring import light_years, p_hat, score, tier_for


def test_p_hat_is_prior_with_no_answers():
    assert p_hat(0, 0, 0.12) == pytest.approx(0.12)


def test_p_hat_moves_towards_live_share():
    # 500 of 1000 players said it, prior thought 1%.
    assert p_hat(500, 1000, 0.01) == pytest.approx((500 + 0.5) / 1050)


def test_p_hat_rejects_bad_counts():
    with pytest.raises(ValueError):
        p_hat(5, 3, 0.1)


@pytest.mark.parametrize(
    ("share", "tier"),
    [
        (0.5, "orbit"),
        (0.20, "orbit"),
        (0.1999, "solar"),
        (0.08, "solar"),
        (0.05, "interstellar"),
        (0.03, "interstellar"),
        (0.02, "nebula"),
        (0.01, "nebula"),
        (0.005, "galaxy"),
        (0.0025, "galaxy"),
        (0.0024, "redshift"),
        (0.0, "redshift"),
    ],
)
def test_tier_boundaries(share, tier):
    assert tier_for(share) == tier


def test_score_gives_points_for_tier():
    s = score(0, 0, 0.001)
    assert (s.tier, s.points) == ("redshift", 100)
    assert score(0, 0, 0.3).points == 10


def test_perfect_day_reaches_edge_of_universe():
    assert light_years(7 * 100) == 14_000_000_000
