from datetime import UTC, date, datetime

from app.days import survey_date


def test_winter_day_turns_at_22_utc():
    assert survey_date(datetime(2026, 12, 14, 21, 59, tzinfo=UTC)) == date(2026, 12, 14)
    assert survey_date(datetime(2026, 12, 14, 22, 0, tzinfo=UTC)) == date(2026, 12, 15)


def test_summer_day_turns_at_21_utc():
    assert survey_date(datetime(2027, 7, 1, 20, 59, tzinfo=UTC)) == date(2027, 7, 1)
    assert survey_date(datetime(2027, 7, 1, 21, 0, tzinfo=UTC)) == date(2027, 7, 2)
