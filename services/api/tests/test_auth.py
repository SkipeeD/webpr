"""Google sign-in, with Google and the database replaced by fakes."""

import uuid
from collections.abc import Iterator
from typing import Any
from urllib.parse import parse_qs, urlsplit

import pytest
from authlib.integrations.starlette_client import OAuthError
from fastapi.testclient import TestClient

from app import auth
from app.db import get_session
from app.main import app
from app.models import User
from app.settings import get_settings

METADATA = {
    "issuer": "https://accounts.google.com",
    "authorization_endpoint": "https://accounts.google.com/o/oauth2/v2/auth",
    "token_endpoint": "https://oauth2.googleapis.com/token",
    "jwks_uri": "https://www.googleapis.com/oauth2/v3/certs",
}


class FakeDb:
    """Just enough of an AsyncSession for the endpoints: commits are counted, nothing is stored."""

    def __init__(self) -> None:
        self.added: list[Any] = []
        self.commits = 0

    def add(self, obj: Any) -> None:
        self.added.append(obj)

    async def commit(self) -> None:
        self.commits += 1


@pytest.fixture
def db() -> Iterator[FakeDb]:
    fake = FakeDb()

    async def session() -> Any:
        yield fake

    app.dependency_overrides[get_session] = session
    yield fake
    app.dependency_overrides.clear()


@pytest.fixture
def client(db: FakeDb, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setattr(
        auth.google(), "_server_metadata", dict(METADATA), raising=False
    )
    monkeypatch.setattr(auth.google(), "server_metadata", dict(METADATA), raising=False)

    async def no_user(db: Any, token: str | None) -> None:
        return None

    monkeypatch.setattr(auth, "user_for_token", no_user)
    # The public address from conftest, as a browser on the real site would send it.
    return TestClient(app, base_url="http://localhost:3000", follow_redirects=False)


def test_tokens_are_stored_only_as_hashes() -> None:
    assert auth.hash_token("abc") == auth.hash_token("abc")
    assert auth.hash_token("abc") != b"abc"
    assert len(auth.hash_token("abc")) == 32


def test_start_sends_the_player_to_google(client: TestClient) -> None:
    response = client.get("/api/auth/google/start")
    assert response.status_code in (302, 307)
    url = urlsplit(response.headers["location"])
    query = parse_qs(url.query)
    assert url.netloc == "accounts.google.com"
    assert query["redirect_uri"] == ["http://localhost:3000/api/auth/google/callback"]
    assert query["scope"] == ["openid email profile"]
    assert query["code_challenge_method"] == ["S256"]
    assert query["prompt"] == ["select_account"]
    assert "state" in query
    # The state rides in its own short-lived cookie, not in server memory.
    assert auth.OAUTH_COOKIE in response.headers["set-cookie"]


def test_start_moves_to_the_public_address_first(client: TestClient) -> None:
    # A Vercel deployment URL: the state cookie set here would never come back from Google.
    response = client.get(
        "/api/auth/google/start",
        headers={"x-forwarded-host": "redshift-abc123.vercel.app"},
    )
    assert response.status_code == 307
    assert (
        response.headers["location"]
        == "http://localhost:3000/api/auth/google/start?moved=1"
    )
    assert "set-cookie" not in response.headers


def test_start_moves_only_once(client: TestClient) -> None:
    response = client.get(
        "/api/auth/google/start?moved=1",
        headers={"x-forwarded-host": "internal.example"},
    )
    assert urlsplit(response.headers["location"]).netloc == "accounts.google.com"


def test_start_refuses_a_localhost_address_on_vercel(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("VERCEL", "1")
    response = client.get("/api/auth/google/start")
    assert response.status_code == 503
    assert "API_PUBLIC_URL" in response.json()["detail"]


def test_start_answers_503_without_credentials(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(get_settings(), "google_client_secret", None)
    assert client.get("/api/auth/google/start").status_code == 503


def test_cancelling_at_google_returns_to_login(client: TestClient) -> None:
    response = client.get("/api/auth/google/callback?error=access_denied")
    assert response.status_code == 303
    assert response.headers["location"] == auth.AFTER_FAILURE


def test_a_callback_without_our_state_is_refused(client: TestClient) -> None:
    response = client.get("/api/auth/google/callback?code=x&state=forged")
    assert response.status_code == 303
    assert response.headers["location"] == auth.AFTER_FAILURE
    assert auth.SESSION_COOKIE not in response.headers.get("set-cookie", "")


def _google_says(
    monkeypatch: pytest.MonkeyPatch, userinfo: dict[str, Any] | Exception
) -> None:
    async def authorize_access_token(request: Any) -> dict[str, Any]:
        if isinstance(userinfo, Exception):
            raise userinfo
        return {"userinfo": userinfo}

    monkeypatch.setattr(auth.google(), "authorize_access_token", authorize_access_token)


def _account(name: str | None) -> User:
    return User(
        id=uuid.uuid4(), kind="account", display_name=name, email="mira@example.com"
    )


@pytest.mark.parametrize(
    ("name", "target"),
    [(None, auth.AFTER_FIRST_SIGN_IN), ("Mira", auth.AFTER_SIGN_IN)],
)
def test_signing_in_sets_the_session_and_asks_new_players_for_a_name(
    client: TestClient,
    db: FakeDb,
    monkeypatch: pytest.MonkeyPatch,
    name: str | None,
    target: str,
) -> None:
    _google_says(
        monkeypatch, {"sub": "g-1", "email": "mira@example.com", "email_verified": True}
    )
    user = _account(name)

    async def google_user(db: Any, **kwargs: Any) -> User:
        assert kwargs["sub"] == "g-1"
        return user

    async def end_session(db: Any, token: str | None) -> None:
        return None

    monkeypatch.setattr(auth, "google_user", google_user)
    monkeypatch.setattr(auth, "end_session", end_session)

    response = client.get("/api/auth/google/callback?code=x&state=y")
    assert response.status_code == 303
    assert response.headers["location"] == target
    cookie = response.headers["set-cookie"]
    assert cookie.startswith(f"{auth.SESSION_COOKIE}=")
    assert "HttpOnly" in cookie and "SameSite=lax" in cookie
    assert db.commits == 1
    (session,) = db.added
    assert session.user_id == user.id
    assert session.token_hash == auth.hash_token(cookie.split(";")[0].split("=", 1)[1])


def test_an_unverified_google_email_is_refused(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    _google_says(
        monkeypatch, {"sub": "g-1", "email": "x@example.com", "email_verified": False}
    )
    response = client.get("/api/auth/google/callback?code=x&state=y")
    assert response.headers["location"] == auth.AFTER_FAILURE


def test_a_failed_code_exchange_returns_to_login(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    _google_says(monkeypatch, OAuthError("invalid_grant"))
    response = client.get("/api/auth/google/callback?code=x&state=y")
    assert response.headers["location"] == auth.AFTER_FAILURE


def test_me_needs_a_session(client: TestClient) -> None:
    assert client.get("/api/me").status_code == 401
    assert client.patch("/api/me", json={"display_name": "Mira"}).status_code == 401


def test_me_and_naming_the_star(client: TestClient, db: FakeDb) -> None:
    user = _account(None)
    app.dependency_overrides[auth.current_user] = lambda: user

    assert client.get("/api/me").json()["display_name"] is None
    response = client.patch("/api/me", json={"display_name": "  Mira Okonkwo  "})
    assert response.status_code == 200
    assert response.json()["display_name"] == "Mira Okonkwo"
    assert db.commits == 1

    assert client.patch("/api/me", json={"display_name": "   "}).status_code == 422
    assert client.patch("/api/me", json={"display_name": "x" * 41}).status_code == 422
