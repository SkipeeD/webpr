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

    # Google sign-in. Without the client ID and secret the sign-in endpoints answer 503.
    google_client_id: str | None = None
    google_client_secret: str | None = None
    # Signs the short-lived cookie that carries the OAuth state through Google and back.
    session_secret: str | None = None
    # The site's address without a trailing slash. The Google callback URL is built from it.
    public_url: str = "http://localhost:3000"

    @property
    def google_configured(self) -> bool:
        return bool(self.google_client_id and self.google_client_secret and self.session_secret)

    @property
    def secure_cookies(self) -> bool:
        """Cookies are Secure everywhere but plain-http localhost."""
        return self.public_url.startswith("https://")


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]  # values come from the environment
