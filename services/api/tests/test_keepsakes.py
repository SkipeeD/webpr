import uuid
from datetime import UTC, datetime
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app import auth, keepsakes
from app.db import get_session
from app.main import app
from app.models import User


@pytest.fixture
def client() -> Any:
    async def no_db() -> Any:
        yield None

    app.dependency_overrides[get_session] = no_db
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_keepsakes_need_a_session(client: TestClient) -> None:
    app.dependency_overrides[auth.current_user] = lambda: None
    assert client.get("/api/me/keepsakes").status_code == 401


def test_a_new_account_has_kept_nothing(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    user = User(id=uuid.uuid4(), kind="account")
    app.dependency_overrides[auth.current_user] = lambda: user
    asked: list[uuid.UUID] = []

    async def kept_by(db: Any, user_id: uuid.UUID) -> list[keepsakes.KeptKeepsake]:
        asked.append(user_id)
        return []

    monkeypatch.setattr(keepsakes, "kept_by", kept_by)
    assert client.get("/api/me/keepsakes").json() == []
    assert asked == [user.id]


def test_kept_keepsakes_are_listed(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    app.dependency_overrides[auth.current_user] = lambda: User(
        id=uuid.uuid4(), kind="account"
    )
    kept = keepsakes.KeptKeepsake(
        keepsake_id="shared",
        step=0,
        kept_at=datetime(2026, 11, 30, tzinfo=UTC),
        survey=141,
        is_new=True,
    )

    async def kept_by(db: Any, user_id: uuid.UUID) -> list[keepsakes.KeptKeepsake]:
        return [kept]

    monkeypatch.setattr(keepsakes, "kept_by", kept_by)
    (row,) = client.get("/api/me/keepsakes").json()
    assert (
        row["keepsake_id"] == "shared"
        and row["survey"] == 141
        and row["is_new"] is True
    )


def test_opening_a_keepsake_marks_it_seen(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    user = User(id=uuid.uuid4(), kind="account")
    app.dependency_overrides[auth.current_user] = lambda: user
    seen: list[tuple[uuid.UUID, str]] = []

    async def mark_seen(db: Any, user_id: uuid.UUID, keepsake_id: str) -> None:
        seen.append((user_id, keepsake_id))

    monkeypatch.setattr(keepsakes, "mark_seen", mark_seen)
    assert client.post("/api/me/keepsakes/shared/seen").status_code == 204
    assert seen == [(user.id, "shared")]


def test_only_a_signed_in_player_can_mark_one_seen(client: TestClient) -> None:
    app.dependency_overrides[auth.current_user] = lambda: None
    assert client.post("/api/me/keepsakes/shared/seen").status_code == 401
