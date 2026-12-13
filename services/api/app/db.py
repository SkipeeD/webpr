"""Database engine and sessions for a serverless API behind Neon's PgBouncer (see ADR 0002)."""

import os
from collections.abc import AsyncIterator
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.pool import NullPool

from app.settings import get_settings

# libpq query parameters that asyncpg doesn't accept as connect() keywords.
_LIBPQ_ONLY = {"sslmode", "channel_binding"}


def to_asyncpg(url: str) -> tuple[str, dict[str, Any]]:
    """Turn a libpq-style Neon URL into a SQLAlchemy asyncpg URL plus connect_args.

    Neon hands out `postgresql://…?sslmode=require&channel_binding=require`. asyncpg rejects
    both parameters, so they are removed and TLS is requested through `ssl` instead.
    """
    parts = urlsplit(url)
    query = dict(parse_qsl(parts.query))
    sslmode = query.get("sslmode")
    kept = {k: v for k, v in query.items() if k not in _LIBPQ_ONLY}

    scheme = parts.scheme.split("+", 1)[0]
    if scheme == "postgres":
        scheme = "postgresql"
    clean = urlunsplit(
        (f"{scheme}+asyncpg", parts.netloc, parts.path, urlencode(kept), "")
    )

    connect_args: dict[str, Any] = {
        # PgBouncer in transaction mode can't keep asyncpg's prepared statements.
        "statement_cache_size": 0,
    }
    if sslmode and sslmode != "disable":
        connect_args["ssl"] = "require"
    return clean, connect_args


def make_engine(url: str, *, pooled: bool = False) -> AsyncEngine:
    """NullPool by default: serverless instances freeze between requests, so pooling happens in
    PgBouncer. `pooled` keeps a few connections open, for a long-running process (local dev):
    opening a TLS connection to Neon from far away costs a few hundred ms per request.
    """
    clean, connect_args = to_asyncpg(url)
    if not pooled:
        return create_async_engine(clean, connect_args=connect_args, poolclass=NullPool)
    return create_async_engine(
        clean,
        connect_args=connect_args,
        pool_size=5,
        # Neon closes idle connections when its compute suspends: check before reuse.
        pool_pre_ping=True,
        pool_recycle=240,
    )


_engine: AsyncEngine | None = None
_sessions: async_sessionmaker[AsyncSession] | None = None


def get_engine() -> AsyncEngine:
    global _engine
    if _engine is None:
        # Vercel sets VERCEL=1 in every deployment; anywhere else is a long-running server.
        _engine = make_engine(
            get_settings().database_url, pooled=not os.environ.get("VERCEL")
        )
    return _engine


async def get_session() -> AsyncIterator[AsyncSession]:
    """FastAPI dependency: one session per request."""
    global _sessions
    if _sessions is None:
        _sessions = async_sessionmaker(get_engine(), expire_on_commit=False)
    async with _sessions() as session:
        yield session
