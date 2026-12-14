import secrets

from fastapi import FastAPI
from starlette.middleware.sessions import SessionMiddleware

from app import auth, cron, game, keepsakes, rooms
from app.settings import get_settings

settings = get_settings()

app = FastAPI(title="Redshift API")

# Only the OAuth state lives in this cookie (Authlib keeps it in request.session). Player
# sessions use their own cookie and the sessions table: see app/auth.py.
app.add_middleware(
    SessionMiddleware,
    # Without a configured secret, sign-in answers 503 anyway; a throwaway key keeps startup safe.
    secret_key=settings.session_secret or secrets.token_urlsafe(32),
    session_cookie=auth.OAUTH_COOKIE,
    max_age=auth.OAUTH_COOKIE_SECONDS,
    same_site="lax",
    https_only=settings.secure_cookies,
)
app.include_router(auth.router)
app.include_router(keepsakes.router)
app.include_router(game.router)
app.include_router(cron.router)
app.include_router(rooms.router)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
