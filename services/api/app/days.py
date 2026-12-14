"""The survey's calendar: a new survey opens at 00:00 Romanian time (2-scoring.md)."""

from datetime import date, datetime
from zoneinfo import ZoneInfo

# A named zone, not a fixed offset: Romania is UTC+2 in winter and UTC+3 in summer.
SURVEY_TZ = ZoneInfo("Europe/Bucharest")


def survey_date(at: datetime) -> date:
    """The date of the survey that is open at `at` (an aware datetime)."""
    return at.astimezone(SURVEY_TZ).date()
