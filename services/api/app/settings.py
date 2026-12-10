from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

SERVICE_ROOT = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """API configuration. Every variable is listed in `.env.example`."""

    model_config = SettingsConfigDict(
        env_prefix="API_",
        env_file=SERVICE_ROOT / ".env",
        extra="ignore",
    )

    # Neon pooled endpoint (host contains `-pooler`): used by the app at runtime.
    database_url: str
    # Neon direct endpoint: used only by Alembic migrations.
    database_url_direct: str | None = None
    # Email or URL for Wikimedia's robot policy, sent in the Wikidata User-Agent.
    wikimedia_contact: str | None = None


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]  # values come from the environment
