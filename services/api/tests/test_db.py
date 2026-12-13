from app.db import to_asyncpg

NEON = (
    "postgresql://user:secret@ep-x-pooler.eu-central-1.aws.neon.tech/neondb"
    "?sslmode=require&channel_binding=require"
)


def test_neon_url_becomes_asyncpg_url_without_libpq_params() -> None:
    url, connect_args = to_asyncpg(NEON)
    assert (
        url
        == "postgresql+asyncpg://user:secret@ep-x-pooler.eu-central-1.aws.neon.tech/neondb"
    )
    assert connect_args == {"statement_cache_size": 0, "ssl": "require"}


def test_local_url_without_sslmode_has_no_ssl() -> None:
    url, connect_args = to_asyncpg(
        "postgres://redshift:redshift@localhost:5432/redshift"
    )
    assert url == "postgresql+asyncpg://redshift:redshift@localhost:5432/redshift"
    assert connect_args == {"statement_cache_size": 0}


def test_other_query_params_are_kept() -> None:
    url, _ = to_asyncpg("postgresql://u:p@h/db?sslmode=disable&application_name=api")
    assert url == "postgresql+asyncpg://u:p@h/db?application_name=api"
