import os

# The app reads its settings at import. Tests never touch the real database or Google.
os.environ.update(
    {
        "API_DATABASE_URL": "postgresql://test:test@localhost:5432/test",
        "API_GOOGLE_CLIENT_ID": "client-id.apps.googleusercontent.com",
        "API_GOOGLE_CLIENT_SECRET": "client-secret",
        "API_SESSION_SECRET": "test-session-secret",
        "API_PUBLIC_URL": "http://localhost:3000",
    }
)
