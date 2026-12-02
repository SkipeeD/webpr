import "server-only";

/**
 * Base URL of the FastAPI service for server-side calls (Server Components, route handlers).
 * On Vercel the "api" service binding injects API_INTERNAL_URL at runtime (not at build time,
 * and not in middleware). Locally it falls back to the dev API on port 8000.
 * Browser code never uses this: it calls same-origin /api/*, which is routed to the API.
 */
function apiBase(): string {
  const base =
    process.env.API_INTERNAL_URL ??
    (process.env.NODE_ENV === "development"
      ? "http://localhost:8000"
      : undefined);
  if (!base)
    throw new Error(
      "API_INTERNAL_URL is not set: is the web service bound to the api service?",
    );
  return base.endsWith("/") ? base : `${base}/`;
}

/** Absolute URL for an API path, e.g. apiUrl("/api/health"). */
export function apiUrl(path: string): URL {
  return new URL(path.replace(/^\//, ""), apiBase());
}
