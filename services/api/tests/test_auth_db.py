"""Sessions and Google accounts against a real Postgres.

Skipped unless API_TEST_DATABASE_URL points at a throwaway database, for example the one from
`docker compose -f infra/compose.dev.yml up db`. Never point it at Neon: it drops every table.
"""

import os
from collections.abc import AsyncIterator
from datetime import UTC, datetime, timedelta

import pytest
import pytest_asyncio
from sqlalchemy import text, update
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app import auth, keepsakes
from app.db import make_engine
from app.models import Base, Day, Keepsake, Session, User

URL = os.environ.get("API_TEST_DATABASE_URL")
pytestmark = [
    pytest.mark.skipif(not URL, reason="API_TEST_DATABASE_URL is not set"),
    pytest.mark.asyncio,
]


@pytest_asyncio.fixture
async def db() -> AsyncIterator[AsyncSession]:
    assert URL
    engine = make_engine(URL)
    async with engine.begin() as conn:
        await conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    async with async_sessionmaker(engine, expire_on_commit=False)() as session:
        yield session
    await engine.dispose()


async def test_a_new_google_player_gets_an_account(db: AsyncSession) -> None:
    user = await auth.google_user(db, sub="g-1", email="a@example.com", current=None)
    await db.commit()
    assert user.kind == "account" and user.display_name is None


async def test_a_returning_player_is_found_by_google_id(db: AsyncSession) -> None:
    first = await auth.google_user(db, sub="g-1", email="old@example.com", current=None)
    await db.commit()
    again = await auth.google_user(db, sub="g-1", email="new@example.com", current=None)
    assert again.id == first.id and again.email == "new@example.com"


async def test_a_guest_who_signs_in_keeps_their_progress(db: AsyncSession) -> None:
    guest = User(kind="guest")
    db.add(guest)
    await db.flush()
    user = await auth.google_user(db, sub="g-2", email="g@example.com", current=guest)
    assert user.id == guest.id and user.kind == "account"


async def test_sessions_find_their_player_until_they_expire_or_end(
    db: AsyncSession,
) -> None:
    user = User(kind="account")
    db.add(user)
    await db.flush()
    token = await auth.start_session(db, user.id)
    await db.commit()
    assert (await auth.user_for_token(db, token)) is not None
    assert (await auth.user_for_token(db, "not-a-token")) is None

    await db.execute(
        update(Session).values(expires_at=datetime.now(UTC) - timedelta(seconds=1))
    )
    assert (await auth.user_for_token(db, token)) is None

    await auth.end_session(db, token)
    await db.commit()
    assert (await db.get(Session, auth.hash_token(token))) is None


async def test_keepsakes_are_listed_with_their_survey_number(db: AsyncSession) -> None:
    user = User(kind="account")
    day = Day(date=datetime(2026, 11, 30, tzinfo=UTC).date(), number=141)
    db.add_all([user, day])
    await db.flush()
    assert await keepsakes.kept_by(db, user.id) == []

    db.add_all(
        [
            Keepsake(user_id=user.id, keepsake_id="shared", day_id=day.id),
            Keepsake(
                user_id=user.id, keepsake_id="strip-three", seen_at=datetime.now(UTC)
            ),
        ]
    )
    await db.flush()
    rows = {k.keepsake_id: k for k in await keepsakes.kept_by(db, user.id)}
    assert rows["shared"].survey == 141 and rows["shared"].is_new
    assert rows["strip-three"].survey is None and not rows["strip-three"].is_new
