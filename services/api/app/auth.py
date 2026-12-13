"""Google sign-in and sessions (1-engineering.md: accounts use Google OAuth via Authlib).

The browser goes to /api/auth/google/start, Google sends it back to /api/auth/google/callback,
and the API sets an httpOnly session cookie. The OAuth state travels in a short-lived signed
cookie, because serverless instances keep nothing in memory between requests.
"""

import hashlib
import logging
import os
import secrets
import uuid
from datetime import UTC, datetime, timedelta
from functools import lru_cache
from typing import Annotated, Any
from urllib.parse import urlsplit

from authlib.integrations.starlette_client import (  # type: ignore[import-untyped]  # no stubs
    OAuth,
    OAuthError,
)
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, StringConstraints
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_session
from app.models import Session, User
from app.settings import get_settings

SESSION_COOKIE = "rs_session"
SESSION_DAYS = 30
# Cookie that carries the OAuth state (and PKCE verifier) to Google and back.
OAUTH_COOKIE = "rs_oauth"
OAUTH_COOKIE_SECONDS = 10 * 60

LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1"}

GOOGLE_METADATA = "https://accounts.google.com/.well-known/openid-configuration"

# Where the web app picks the flow up again (see AuthScreen.tsx).
AFTER_FIRST_SIGN_IN = "/login?google=new"
AFTER_SIGN_IN = "/login?google=back"
AFTER_FAILURE = "/login?google=failed"

log = logging.getLogger("redshift.auth")

router = APIRouter(prefix="/api")
Db = Annotated[AsyncSession, Depends(get_session)]


@lru_cache
def google() -> Any:
    """The Authlib client for Google, built on first use so the app starts without credentials."""
    settings = get_settings()
    oauth = OAuth()
    oauth.register(
        "google",
        client_id=settings.google_client_id,
        client_secret=settings.google_client_secret,
        server_metadata_url=GOOGLE_METADATA,
        client_kwargs={
            "scope": "openid email profile",
            "code_challenge_method": "S256",
        },
    )
    return oauth.google


def hash_token(token: str) -> bytes:
    return hashlib.sha256(token.encode()).digest()


async def start_session(db: AsyncSession, user_id: uuid.UUID) -> str:
    """Store a new session and return its token, for the cookie."""
    token = secrets.token_urlsafe(32)
    expires = datetime.now(UTC) + timedelta(days=SESSION_DAYS)
    db.add(Session(token_hash=hash_token(token), user_id=user_id, expires_at=expires))
    return token


async def user_for_token(db: AsyncSession, token: str | None) -> User | None:
    if not token:
        return None
    row = await db.execute(
        select(User)
        .join(Session, Session.user_id == User.id)
        .where(
            Session.token_hash == hash_token(token),
            Session.expires_at > datetime.now(UTC),
        )
    )
    return row.scalar_one_or_none()


async def end_session(db: AsyncSession, token: str | None) -> None:
    if token:
        await db.execute(delete(Session).where(Session.token_hash == hash_token(token)))


async def google_user(
    db: AsyncSession, *, sub: str, email: str, current: User | None
) -> User:
    """The player behind a Google account.

    Someone who signed in before is found by Google's ID. A guest signing in for the first time
    becomes the account, so their nights, streak and keepsakes come along. Otherwise a new
    account is created.
    """
    found = (
        await db.execute(select(User).where(User.google_sub == sub))
    ).scalar_one_or_none()
    if found is not None:
        found.email = email
        return found
    if current is not None and current.kind == "guest":
        current.kind, current.google_sub, current.email = "account", sub, email
        return current
    user = User(kind="account", google_sub=sub, email=email)
    db.add(user)
    await db.flush()
    return user


def set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=SESSION_DAYS * 24 * 60 * 60,
        httponly=True,
        secure=get_settings().secure_cookies,
        samesite="lax",
        path="/",
    )


async def current_user(request: Request, db: Db) -> User | None:
    return await user_for_token(db, request.cookies.get(SESSION_COOKIE))


CurrentUser = Annotated[User | None, Depends(current_user)]


def _require_google() -> None:
    settings = get_settings()
    if not settings.google_configured:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "Google sign-in isn't set up."
        )
    # Vercel sets VERCEL=1 in every deployment. There, the localhost default means
    # API_PUBLIC_URL is missing, and Google would send players to their own machine.
    if (
        os.environ.get("VERCEL")
        and urlsplit(settings.public_url).hostname in LOCAL_HOSTS
    ):
        log.error(
            "API_PUBLIC_URL is %s on Vercel: set it to the site's address",
            settings.public_url,
        )
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Google sign-in isn't set up: API_PUBLIC_URL is missing on this deployment.",
        )


def _site_host(request: Request) -> str:
    """The address the browser used. Behind Vercel's rewrite it arrives as X-Forwarded-Host."""
    return request.headers.get("x-forwarded-host") or request.headers.get("host") or ""


@router.get("/auth/google/start", dependencies=[Depends(_require_google)])
async def google_start(request: Request) -> Response:
    public_url = get_settings().public_url
    # The OAuth state cookie belongs to the address that set it, and Google always returns to
    # public_url. Starting anywhere else (a Vercel deployment URL, 127.0.0.1) would lose the
    # state on the way back, so start again at the right address. Once only: no loops.
    if (
        _site_host(request) != urlsplit(public_url).netloc
        and "moved" not in request.query_params
    ):
        return RedirectResponse(
            f"{public_url}/api/auth/google/start?moved=1",
            status.HTTP_307_TEMPORARY_REDIRECT,
        )
    redirect_uri = f"{public_url}/api/auth/google/callback"
    response: Response = await google().authorize_redirect(
        request, redirect_uri, prompt="select_account"
    )
    return response


@router.get("/auth/google/callback", dependencies=[Depends(_require_google)])
async def google_callback(request: Request, db: Db, me: CurrentUser) -> Response:
    # The player cancelled at Google, or Google refused.
    if "error" in request.query_params:
        log.warning(
            "Google sign-in: Google returned error=%s", request.query_params["error"]
        )
        return RedirectResponse(AFTER_FAILURE, status.HTTP_303_SEE_OTHER)
    try:
        token = await google().authorize_access_token(request)
    except OAuthError as e:
        # mismatching_state: the state cookie didn't come back (another address, an expired
        # 10-minute window, or an old callback URL opened again). invalid_grant: the code was
        # already used or expired.
        log.warning(
            "Google sign-in failed: %s (%s); host=%s, state cookie %s",
            e.error,
            e.description,
            _site_host(request),
            "present" if OAUTH_COOKIE in request.cookies else "missing",
        )
        return RedirectResponse(AFTER_FAILURE, status.HTTP_303_SEE_OTHER)

    info = token.get("userinfo") or {}
    if not info.get("sub") or not info.get("email") or not info.get("email_verified"):
        log.warning("Google sign-in refused: no verified email in the ID token")
        return RedirectResponse(AFTER_FAILURE, status.HTTP_303_SEE_OTHER)

    user = await google_user(db, sub=info["sub"], email=info["email"], current=me)
    old = request.cookies.get(SESSION_COOKIE)
    await end_session(db, old)
    session_token = await start_session(db, user.id)
    await db.commit()

    target = AFTER_FIRST_SIGN_IN if user.display_name is None else AFTER_SIGN_IN
    response = RedirectResponse(target, status.HTTP_303_SEE_OTHER)
    set_session_cookie(response, session_token)
    return response


@router.post("/auth/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(request: Request, db: Db) -> Response:
    await end_session(db, request.cookies.get(SESSION_COOKIE))
    await db.commit()
    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    response.delete_cookie(SESSION_COOKIE, path="/")
    return response


class Me(BaseModel):
    id: uuid.UUID
    kind: str
    display_name: str | None
    email: str | None


class MeUpdate(BaseModel):
    # The star's name, as the sky will call it.
    display_name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)
    ]


def _me(user: User) -> Me:
    return Me(
        id=user.id, kind=user.kind, display_name=user.display_name, email=user.email
    )


def _signed_in(me: User | None) -> User:
    if me is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not signed in.")
    return me


@router.get("/me")
async def read_me(me: CurrentUser) -> Me:
    return _me(_signed_in(me))


@router.patch("/me")
async def update_me(body: MeUpdate, me: CurrentUser, db: Db) -> Me:
    user = _signed_in(me)
    user.display_name = body.display_name
    await db.commit()
    return _me(user)
