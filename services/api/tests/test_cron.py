"""The scheduled jobs (app/cron.py), with Wikidata and the model faked.

The database tests are skipped unless API_TEST_DATABASE_URL points at a throwaway database.
"""

import os
from collections.abc import AsyncIterator
from datetime import UTC, datetime

import httpx
import pytest
import pytest_asyncio
from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app import cron, game
from app.bank.schedule import DAY_MIX
from app.bank.templates import load_bank
from app.bank.wikidata import WikidataItem
from app.db import get_session, make_engine
from app.main import app
from app.models import Base, Day, Prompt
from app.settings import Settings, get_settings

URL = os.environ.get("API_TEST_DATABASE_URL")
needs_db = pytest.mark.skipif(not URL, reason="API_TEST_DATABASE_URL is not set")
AUTH = {"Authorization": "Bearer s3cret"}


def settings() -> Settings:
    return get_settings().model_copy(
        update={
            "cron_secret": "s3cret",
            "wikimedia_contact": "test",
            "llm_key": None,
        }
    )


def test_pick_keeps_the_day_mix():
    bank = load_bank()
    used: list[str] = []
    groups = []
    for _ in range(7):
        v = cron.pick(bank, datetime(2027, 1, 1).date(), used, {}, {})
        assert v is not None and v.variant_id not in used
        used.append(v.variant_id)
        groups.append(v.group)
    assert {g: groups.count(g) for g in DAY_MIX} == DAY_MIX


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
    maker: async_sessionmaker[AsyncSession], monkeypatch: pytest.MonkeyPatch
) -> AsyncIterator[httpx.AsyncClient]:
    async def session() -> AsyncIterator[AsyncSession]:
        async with maker() as s:
            yield s

    async def items(*_: object) -> list[WikidataItem]:
        return [WikidataItem(f"Q{n}", 100 - n, f"Thing {n}") for n in range(20)]

    monkeypatch.setattr(cron, "fetch_items", items)
    monkeypatch.setattr(game, "now", lambda: datetime(2027, 1, 1, 12, tzinfo=UTC))
    app.dependency_overrides[get_session] = session
    app.dependency_overrides[get_settings] = settings
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as c:
        yield c
    app.dependency_overrides.clear()


@needs_db
@pytest.mark.asyncio
async def test_the_secret_is_required(client: httpx.AsyncClient):
    assert (await client.post("/api/internal/cron/step")).status_code == 401
    wrong = {"Authorization": "Bearer nope"}
    r = await client.post("/api/internal/cron/check", headers=wrong)
    assert r.status_code == 401


@needs_db
@pytest.mark.asyncio
async def test_steps_build_days_one_prompt_at_a_time(
    client: httpx.AsyncClient, maker: async_sessionmaker[AsyncSession]
):
    async def step() -> str:
        r = await client.post("/api/internal/cron/step", headers=AUTH)
        assert r.status_code == 200, r.text
        return r.json()["done"]

    async def statuses() -> list[str]:
        async with maker() as db:
            return list(await db.scalars(select(Day.status).order_by(Day.date)))

    check = "/api/internal/cron/check"
    assert (await client.post(check, headers=AUTH)).status_code == 503

    for _ in range(6):
        await step()
    assert await statuses() == ["building"]
    await step()
    assert await statuses() == ["scheduled"]

    for _ in range(7 * cron.DAYS_AHEAD):
        await step()
    assert await statuses() == ["scheduled"] * (cron.DAYS_AHEAD + 1)
    assert await step() == "nothing to do"
    assert (await client.post(check, headers=AUTH)).status_code == 200
    async with maker() as db:
        assert await db.scalar(select(func.count()).select_from(Prompt)) == 7 * 8
