"""Room questions (app/rooms.py).

Skipped unless API_TEST_DATABASE_URL points at a throwaway database.
"""

import os

import pytest

from app.scoring import REDSHIFT, SCORING_THRESHOLDS
from tests.test_game_db import client, clock, maker, seed_today  # noqa: F401

pytestmark = [
    pytest.mark.skipif(
        not os.environ.get("API_TEST_DATABASE_URL"),
        reason="API_TEST_DATABASE_URL is not set",
    ),
    pytest.mark.asyncio,
]


async def test_draws_from_every_built_day_and_saves_the_asked_for_last(
    client,  # noqa: F811
    maker,  # noqa: F811
    clock,  # noqa: F811
):
    await seed_today(maker)  # today's survey, not yet over
    drawn = (await client.get("/api/rooms/questions?count=12")).json()
    assert len(drawn) > 1
    assert len({q["text"] for q in drawn}) == len(drawn)
    assert all(q["answers"] > 0 for q in drawn)

    asked = "&".join(f"exclude={q['prompt_id']}" for q in drawn[1:])
    (only,) = (await client.get(f"/api/rooms/questions?count=1&{asked}")).json()
    assert only["prompt_id"] == drawn[0]["prompt_id"]
    everything = (await client.get(f"/api/rooms/questions?count=12&{asked}")).json()
    assert len(everything) == len(drawn)


async def test_checks_an_answer_or_suggests_one(client, maker, clock):  # noqa: F811
    await seed_today(maker)
    drawn = (await client.get("/api/rooms/questions?count=12")).json()
    moons = next(q for q in drawn if q["text"].startswith("Name a moon of Jupiter"))

    async def check(text: str, prompt_id: int = moons["prompt_id"]) -> dict:
        body = {"prompt_id": prompt_id, "text": text}
        return (await client.post("/api/rooms/check", json=body)).json()

    typo = await check("ganymed")
    assert (typo["answer_id"], typo["suggestion"]) == (None, "Ganymede")
    found = await check("Ganymede")
    assert found["answer"] == "Ganymede"
    assert found["tier"] in {name for name, _ in SCORING_THRESHOLDS} | {REDSHIFT}
    assert found["points"] > 0
    assert (await check("Titan"))["answer_id"] is None
    assert (await check("gany"))["suggestion"] == "Ganymede"
    body = {"prompt_id": 999_999, "text": "Io"}
    assert (await client.post("/api/rooms/check", json=body)).status_code == 404
