"""Room questions (app/rooms.py).

Skipped unless API_TEST_DATABASE_URL points at a throwaway database.
"""

import os
from datetime import timedelta

import pytest

from app.scoring import REDSHIFT, SCORING_THRESHOLDS
from tests.test_game_db import NOW, client, clock, maker, seed_today  # noqa: F401

pytestmark = [
    pytest.mark.skipif(
        not os.environ.get("API_TEST_DATABASE_URL"),
        reason="API_TEST_DATABASE_URL is not set",
    ),
    pytest.mark.asyncio,
]


async def test_an_unplayed_day_lends_one_question_only(client, maker, clock):  # noqa: F811
    await seed_today(maker)  # survey number 1, so it lends position 2
    seen = set()
    for _ in range(5):
        (only,) = (await client.get("/api/rooms/questions")).json()
        seen.add(only["text"])
    assert seen == {"Name a moon of Jupiter (2)"}
    assert only["answers"] > 0

    async def check(prompt_id: int) -> int:
        body = {"prompt_id": prompt_id, "text": "Io"}
        return (await client.post("/api/rooms/check", json=body)).status_code

    assert await check(only["prompt_id"]) == 200
    assert await check(only["prompt_id"] + 1) == 404


async def test_a_past_day_lends_any_question_one_at_a_time(client, maker, clock):  # noqa: F811
    await seed_today(maker)
    clock.t = NOW + timedelta(days=1)
    seen = set()
    for _ in range(40):
        (only,) = (await client.get("/api/rooms/questions?count=6")).json()
        seen.add(only["prompt_id"])
    assert len(seen) > 1

    async def check(text: str) -> dict:
        body = {"prompt_id": only["prompt_id"], "text": text}
        return (await client.post("/api/rooms/check", json=body)).json()

    found = await check("ganymed")
    assert found["answer"] == "Ganymede"
    assert found["tier"] in {name for name, _ in SCORING_THRESHOLDS} | {REDSHIFT}
    assert found["points"] > 0
    assert await check("Titan") == {
        "answer_id": None,
        "answer": None,
        "tier": None,
        "points": 0,
    }
