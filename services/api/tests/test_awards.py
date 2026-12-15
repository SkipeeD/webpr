from datetime import UTC, datetime

import pytest

from app.awards import Night, StreakState, earned, local_hour, next_streak


def night(**changes: object) -> Night:
    base = {
        "tiers": [
            "orbit",
            "solar",
            "interstellar",
            "nebula",
            "orbit",
            "solar",
            "orbit",
        ],
        "ms_taken": [12_000] * 7,
        "only_one": False,
        "local_hour": 20,
        "streak": 1,
        "came_back": False,
        "total_nights": 1,
        "total_answered": 7,
        "rare_nights_in_a_row": 0,
    }
    return Night(**{**base, **changes})  # type: ignore[arg-type]


def test_an_ordinary_first_night() -> None:
    assert earned(night()) == {
        "ring-orbit": 0,
        "ring-solar": 0,
        "ring-interstellar": 0,
        "ring-nebula": 0,
        "no-miss": 0,
        "first-night": 0,
    }


def test_a_miss_loses_no_miss_and_quick() -> None:
    got = earned(night(tiers=["orbit"] * 6 + [None], ms_taken=[1000] * 7))
    assert "no-miss" not in got and "quick" not in got


def test_quick_needs_every_answer_under_ten_seconds() -> None:
    assert "quick" in earned(night(ms_taken=[9_999] * 7))
    assert "quick" not in earned(night(ms_taken=[9_999] * 6 + [10_000]))
    assert "quick" not in earned(night(ms_taken=[1000] * 6 + [None]))


def test_rare_means_galaxy_or_redshift() -> None:
    three = ["galaxy", "redshift", "galaxy", "nebula", "orbit", "orbit", "orbit"]
    assert "three-rare" in earned(night(tiers=three))
    assert "three-rare" not in earned(night(tiers=["nebula"] * 7))
    got = earned(night(tiers=["redshift"] * 7))
    assert "all-rare" in got and "three-rare" in got


@pytest.mark.parametrize(
    ("streak", "step"), [(2, None), (3, 0), (6, 0), (7, 1), (29, 1), (30, 2), (400, 2)]
)
def test_nights_in_a_row_grows(streak: int, step: int | None) -> None:
    assert earned(night(streak=streak)).get("nights-in-a-row") == step


def test_long_night_and_other_counts() -> None:
    got = earned(
        night(
            total_nights=100,
            total_answered=100,
            rare_nights_in_a_row=7,
            came_back=True,
            only_one=True,
            local_hour=3,
        )
    )
    for k in (
        "nights-10",
        "nights-50",
        "nights-100",
        "hundred-targets",
        "rare-run",
        "came-back",
        "only-one",
        "after-midnight",
    ):
        assert k in got
    assert "nights-365" not in got


def test_after_midnight_uses_the_players_clock() -> None:
    at = datetime(2026, 12, 13, 22, 30, tzinfo=UTC)
    assert local_hour(at, None) is None
    assert local_hour(at, 120) == 0  # 00:30 two hours east
    assert local_hour(at, -300) == 17
    assert "after-midnight" not in earned(night(local_hour=5))


def test_streak_counts_and_cloudy_nights_cover_gaps() -> None:
    s = next_streak(StreakState(0, 0, 0), None)
    assert s == StreakState(1, 1, 0)
    s = StreakState(6, 6, 0)
    s = next_streak(s, 0)
    assert s == StreakState(7, 7, 1)  # seven in a row earns a cloudy night
    s = next_streak(s, 1)
    assert s == StreakState(8, 8, 0)  # ...spent on the missed night
    s = next_streak(s, 1)
    assert s == StreakState(1, 8, 0)  # none left: the streak starts again


def test_cloudy_nights_are_capped_at_two() -> None:
    assert next_streak(StreakState(13, 13, 2), 0).cloudy == 2


def test_the_newer_keepsakes() -> None:
    assert "first-night" not in earned(night(total_nights=0))
    assert "common-ground" in earned(night(tiers=["orbit"] * 7))
    # One answer that isn't the commonest, or a miss, spoils it.
    assert "common-ground" not in earned(night(tiers=["orbit"] * 6 + ["solar"]))
    assert "common-ground" not in earned(night(tiers=["orbit"] * 6 + [None]))
    assert "double-redshift" in earned(night(tiers=["redshift"] * 2 + ["orbit"] * 5))
    assert "double-redshift" not in earned(night(tiers=["redshift"] + ["orbit"] * 6))
    assert "targets-500" in earned(night(total_answered=500))
    assert "targets-500" not in earned(night(total_answered=499))


def test_dawn_watch_is_five_to_eight_in_the_morning() -> None:
    assert "dawn-watch" in earned(night(local_hour=5))
    assert "dawn-watch" in earned(night(local_hour=7))
    assert "dawn-watch" not in earned(night(local_hour=8))
    assert "dawn-watch" not in earned(night(local_hour=None))
