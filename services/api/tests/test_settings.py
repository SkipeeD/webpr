from app.settings import Settings


def test_values_pasted_with_quotes_still_work() -> None:
    settings = Settings(
        database_url='  "postgresql://u:p@ep-x-pooler.neon.tech/db?sslmode=require"  ',
        public_url="'https://redshiftgame.vercel.app'",
    )
    assert (
        settings.database_url
        == "postgresql://u:p@ep-x-pooler.neon.tech/db?sslmode=require"
    )
    assert settings.public_url == "https://redshiftgame.vercel.app"
    assert settings.secure_cookies
