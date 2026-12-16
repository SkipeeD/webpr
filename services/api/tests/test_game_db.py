"""The single-player endpoints against a real Postgres.

Skipped unless API_TEST_DATABASE_URL points at a throwaway database, for example the one from
`docker compose -f infra/compose.dev.yml up db`. Never point it at Neon: it drops every table.
"""

import os
from collections.abc import AsyncIterator
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
import pytest
import pytest_asyncio
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app import game
from app.db import get_session, make_engine
from app.main import app
from app.models import Answer, AnswerAlias, Base, Day, Prompt

URL = os.environ.get("API_TEST_DATABASE_URL")
pytestmark = [
    pytest.mark.skipif(not URL, reason="API_TEST_DATABASE_URL is not set"),
    pytest.mark.asyncio,
]

NOW = datetime(2026, 12, 13, 20, 0, tzinfo=UTC)
MOONS = {"Europa": 0.4, "Ganymede": 0.3, "Io": 0.2995, "Callisto": 0.0005}


class Clock:
    def __init__(self) -> None:
        self.t = NOW

    def __call__(self) -> datetime:
        return self.t


@pytest_asyncio.fixture
async def maker() -> AsyncIterator[async_sessionmaker[AsyncSession]]:
    assert URL
    engine = make_engine(URL)
    async with engine.begin() as conn:
        await conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    yield async_sessionmaker(engine, expire_on_commit=False)
    await engine.dispose()


@pytest_asyncio.fixture
async def client(
    maker: async_sessionmaker[AsyncSession],
) -> AsyncIterator[httpx.AsyncClient]:
    async def session() -> AsyncIterator[AsyncSession]:
        async with maker() as s:
            yield s

    app.dependency_overrides[get_session] = session
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(
        transport=transport, base_url="http://localhost:3000"
    ) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
def clock(monkeypatch: pytest.MonkeyPatch) -> Clock:
    c = Clock()
    monkeypatch.setattr(game, "now", c)
    return c


async def seed_today(
    maker: async_sessionmaker[AsyncSession],
    status: str = "scheduled",
    crowded: bool = False,
) -> None:
    """Today's day. `crowded` gives every prompt 300 answers: Redshift needs a long list."""
    async with maker() as db:
        day = Day(date=NOW.date(), number=1, status=status)
        db.add(day)
        await db.flush()
        for position in range(1, 8):
            prompt = Prompt(
                day_id=day.id,
                position=position,
                text=f"Name a moon of Jupiter ({position})",
                category="science",
                status="approved",
            )
            db.add(prompt)
            await db.flush()
            for name, prior in MOONS.items():
                answer = Answer(prompt_id=prompt.id, canonical=name, prior_p=prior)
                db.add(answer)
                await db.flush()
                db.add(AnswerAlias(answer_id=answer.id, alias=name.lower()))
            for i in range(300 if crowded else 0):
                filler = Answer(prompt_id=prompt.id, canonical=f"Moon {i}", prior_p=0)
                db.add(filler)
                await db.flush()
                db.add(AnswerAlias(answer_id=filler.id, alias=f"moon {i}"))
        await db.commit()


async def test_today_without_a_day_is_404(
    client: httpx.AsyncClient, clock: Clock
) -> None:
    assert (await client.get("/api/days/today")).status_code == 404


async def test_draft_days_are_not_playable(
    client: httpx.AsyncClient, maker: Any, clock: Clock
) -> None:
    await seed_today(maker, status="draft")
    assert (await client.get("/api/days/today")).status_code == 404


async def test_today_shows_the_day(
    client: httpx.AsyncClient, maker: Any, clock: Clock
) -> None:
    await seed_today(maker)
    body = (await client.get("/api/days/today")).json()
    assert body == {"date": "2026-12-13", "number": 1, "prompt_count": 7, "run": None}


async def test_next_starts_a_guest_run(
    client: httpx.AsyncClient, maker: Any, clock: Clock
) -> None:
    await seed_today(maker)
    r = await client.post("/api/runs/today/next")
    assert r.status_code == 200
    assert "rs_session" in r.cookies
    body = r.json()
    assert body["position"] == 1 and body["seconds_left"] == 25.0
    assert body["text"].startswith("Name a moon")

    # A reload shows the same target with the timer still running.
    clock.t += timedelta(seconds=10)
    again = (await client.post("/api/runs/today/next")).json()
    assert again["prompt_id"] == body["prompt_id"] and again["seconds_left"] == 15.0


async def test_answer_scores_and_locks(
    client: httpx.AsyncClient, maker: Any, clock: Clock
) -> None:
    await seed_today(maker, crowded=True)
    target = (await client.post("/api/runs/today/next")).json()
    clock.t += timedelta(seconds=5)
    r = await client.post(
        "/api/runs/today/answer",
        # Final, so the misspelling counts without being asked about.
        json={"prompt_id": target["prompt_id"], "text": "Calisto", "final": True},
    )
    body = r.json()
    assert {k: body[k] for k in ("status", "tier", "points", "answer", "reason")} == {
        "status": "accepted",
        "tier": "redshift",
        "points": 100,
        "answer": "Callisto",
        "reason": "matched",
    }
    assert body["distance_ly"] == 2_000_000_000 and body["total_points"] == 100
    # Callisto's 0.05% prior is under the floor: half an even share of 304 answers.
    assert body["share"] == pytest.approx(0.5 / 304)
    assert [c["answer"] for c in body["most_common"]] == ["Europa", "Ganymede"]
    assert body["finished"] is False

    # One answer per target.
    again = await client.post(
        "/api/runs/today/answer", json={"prompt_id": target["prompt_id"], "text": "Io"}
    )
    assert again.status_code == 409
    today = (await client.get("/api/days/today")).json()
    assert today["run"] == {
        "position": 1,
        "finished": False,
        "points": 100,
        "distance_ly": 2_000_000_000,
        "results": [
            {
                "position": 1,
                "prompt": "Name a moon of Jupiter (1)",
                "typed": "Calisto",
                "answer": "Callisto",
                "tier": "redshift",
                "points": 100,
            }
        ],
    }


async def test_most_wrote_leaves_out_the_players_own_answer(
    client: httpx.AsyncClient, maker: Any, clock: Clock
) -> None:
    await seed_today(maker)
    target = (await client.post("/api/runs/today/next")).json()
    # Io's prior (29.95%) is just under Ganymede's (30%): counting this answer would lift Io
    # into the top two.
    body = await answer(client, target["prompt_id"], "Io")
    assert [c["answer"] for c in body["most_common"]] == ["Europa", "Ganymede"]


async def test_answer_needs_the_open_target(
    client: httpx.AsyncClient, maker: Any, clock: Clock
) -> None:
    await seed_today(maker)
    assert (
        await client.post("/api/runs/today/answer", json={"prompt_id": 1, "text": "Io"})
    ).status_code == 401
    target = (await client.post("/api/runs/today/next")).json()
    wrong = await client.post(
        "/api/runs/today/answer",
        json={"prompt_id": target["prompt_id"] + 1, "text": "Io"},
    )
    assert wrong.status_code == 409


async def test_late_answer_is_a_miss(
    client: httpx.AsyncClient, maker: Any, clock: Clock
) -> None:
    await seed_today(maker)
    target = (await client.post("/api/runs/today/next")).json()
    clock.t += timedelta(seconds=25, milliseconds=751)
    body = (
        await client.post(
            "/api/runs/today/answer",
            json={"prompt_id": target["prompt_id"], "text": "Europa"},
        )
    ).json()
    assert (body["status"], body["reason"], body["points"]) == ("miss", "late", 0)


async def answer(
    client: httpx.AsyncClient, prompt_id: int, text: str, **extra: Any
) -> Any:
    body = {"prompt_id": prompt_id, "text": text, **extra}
    return (await client.post("/api/runs/today/answer", json=body)).json()


async def test_an_answer_that_does_not_land_can_be_retried(
    client: httpx.AsyncClient, maker: Any, clock: Clock
) -> None:
    await seed_today(maker)
    target = (await client.post("/api/runs/today/next")).json()
    first = await answer(client, target["prompt_id"], "Titan")
    assert (first["status"], first["reason"], first["suggestion"]) == (
        "retry",
        "unknown",
        None,
    )
    clock.t += timedelta(seconds=3)
    second = await answer(client, target["prompt_id"], "Europa")
    assert (second["status"], second["tier"]) == ("accepted", "orbit")


async def test_a_misspelt_answer_is_asked_about_first(
    client: httpx.AsyncClient, maker: Any, clock: Clock
) -> None:
    await seed_today(maker)
    target = (await client.post("/api/runs/today/next")).json()
    asked = await answer(client, target["prompt_id"], "Calisto")
    assert (asked["status"], asked["reason"], asked["suggestion"]) == (
        "retry",
        "unsure",
        "Callisto",
    )
    sent = await answer(client, target["prompt_id"], asked["suggestion"])
    assert (sent["status"], sent["answer"]) == ("accepted", "Callisto")


async def test_a_near_miss_gets_one_suggestion(
    client: httpx.AsyncClient, maker: Any, clock: Clock
) -> None:
    await seed_today(maker)
    target = (await client.post("/api/runs/today/next")).json()
    body = await answer(client, target["prompt_id"], "Ganym")
    assert (body["status"], body["suggestion"]) == ("retry", "Ganymede")


async def test_when_time_runs_out_a_miss_is_final(
    client: httpx.AsyncClient, maker: Any, clock: Clock
) -> None:
    await seed_today(maker)
    target = (await client.post("/api/runs/today/next")).json()
    clock.t += timedelta(seconds=25)
    body = await answer(client, target["prompt_id"], "Titan", final=True)
    assert (body["status"], body["reason"]) == ("miss", "unknown")
    assert [c["answer"] for c in body["most_common"]] == ["Europa", "Ganymede"]
    assert (await client.post("/api/runs/today/next")).json()["position"] == 2


async def test_a_timed_out_target_is_skipped(
    client: httpx.AsyncClient, maker: Any, clock: Clock
) -> None:
    await seed_today(maker)
    await client.post("/api/runs/today/next")
    clock.t += timedelta(minutes=2)
    assert (await client.post("/api/runs/today/next")).json()["position"] == 2


async def test_full_run(client: httpx.AsyncClient, maker: Any, clock: Clock) -> None:
    await seed_today(maker)
    for position in range(1, 8):
        target = (await client.post("/api/runs/today/next")).json()
        assert target["position"] == position
        body = (
            await client.post(
                "/api/runs/today/answer",
                json={"prompt_id": target["prompt_id"], "text": "Europa"},
            )
        ).json()
        assert body["tier"] == "orbit"
        assert body["finished"] is (position == 7)
    assert (await client.post("/api/runs/today/next")).status_code == 409
    run = (await client.get("/api/days/today")).json()["run"]
    assert (run["position"], run["finished"], run["points"]) == (7, True, 70)
    assert [r["tier"] for r in run["results"]] == ["orbit"] * 7


async def test_the_chart_opens_only_after_the_survey(
    client: httpx.AsyncClient, maker: Any, clock: Clock
) -> None:
    await seed_today(maker)
    target = (await client.post("/api/runs/today/next")).json()
    await answer(client, target["prompt_id"], "Callisto")
    assert (await client.get("/api/runs/today/chart/1")).status_code == 403
    for _ in range(6):
        t = (await client.post("/api/runs/today/next")).json()
        await answer(client, t["prompt_id"], "Europa")
    chart = (await client.get("/api/runs/today/chart/1")).json()
    assert chart["total"] == 4
    assert [a["answer"] for a in chart["answers"]][:2] == ["Europa", "Ganymede"]
    callisto = next(a for a in chart["answers"] if a["answer"] == "Callisto")
    assert callisto["yours"] is True
    # The tier on the chart is the one the player was given, not a recount including them.
    first = (await client.get("/api/days/today")).json()["run"]["results"][0]
    assert (callisto["tier"], callisto["points"]) == (first["tier"], first["points"])


async def test_finishing_the_survey_keeps_keepsakes(
    client: httpx.AsyncClient, maker: Any, clock: Clock
) -> None:
    await seed_today(maker)
    last: Any = None
    for _ in range(7):
        target = (await client.post("/api/runs/today/next")).json()
        # 01:00 on the player's clock: after midnight.
        last = await answer(client, target["prompt_id"], "Callisto", utc_offset_min=300)
    kept = {k["keepsake_id"] for k in last["kept"]}
    assert {
        "no-miss",
        "quick",
        "only-one",
        "after-midnight",
        f"ring-{last['tier']}",
    } <= kept
    assert "nights-in-a-row" not in kept  # one night isn't a streak yet

    shelf = {k["keepsake_id"] for k in (await client.get("/api/me/keepsakes")).json()}
    assert kept <= shelf
    assert (await client.post("/api/runs/today/shared")).json() == [
        {"keepsake_id": "shared", "step": 0}
    ]
    assert (await client.post("/api/runs/today/shared")).json() == []


async def test_priors_blend_simulated_players_and_rerun_from_wikidata(
    maker: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    from sqlalchemy import select

    from app import priors
    from app.settings import get_settings

    await seed_today(maker)
    calls: list[str] = []

    async def fake_simulate(client: Any, settings: Any, text: str, pause_s=0) -> Any:
        calls.append(text)
        return ["Callisto"] * 150 + ["Europa"] * 50, {"fake"}

    monkeypatch.setattr(priors, "simulate", fake_simulate)
    async with maker() as db:
        day = (await db.execute(select(Day))).scalar_one()
        await priors.sample_day(db, None, get_settings(), day, write=True, position=1)
        await priors.sample_day(db, None, get_settings(), day, write=True, position=1)
        prompt = (
            await db.execute(select(Prompt).where(Prompt.position == 1))
        ).scalar_one()
        rows = {
            a.canonical: a
            for a in (
                await db.execute(select(Answer).where(Answer.prompt_id == prompt.id))
            )
            .scalars()
            .all()
        }
    assert prompt.priors_sampled == 200
    callisto = rows["Callisto"]
    # Blended from the Wikidata prior, which is kept: (150 + 20·w) / (200 + 20).
    assert callisto.wiki_p is not None
    assert callisto.prior_p == pytest.approx((150 + 20 * callisto.wiki_p) / 220)
    # Run twice, blended once: the second run started again from wiki_p.
    assert len(calls) == 2
    assert sum(a.prior_p for a in rows.values()) == pytest.approx(1.0)
