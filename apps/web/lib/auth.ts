// Google sign-in and the signed-in player, through FastAPI (services/api/app/auth.py).
// Same origin: /api/* reaches the API, so the httpOnly session cookie rides along by itself.

/** The API's httpOnly session cookie. Only the server can read it (see lib/me.server.ts). */
export const SESSION_COOKIE = "rs_session";

/** The signed-in player. Replace with the generated type once packages/api-client is generated. */
export type Me = {
  id: string;
  kind: "guest" | "account";
  /** The star's name. Null until the player names it after a first Google sign-in. */
  display_name: string | null;
  email: string | null;
};

/** How the API sends the player back after Google (the `google` query parameter). */
export type GoogleReturn = "new" | "back" | "failed";

export function googleReturn(search: string): GoogleReturn | null {
  const value = new URLSearchParams(search).get("google");
  return value === "new" || value === "back" || value === "failed"
    ? value
    : null;
}

/** Leaves the page for Google. The API brings the player back to /login?google=… */
export function startGoogleSignIn() {
  window.location.assign("/api/auth/google/start");
}

/** The signed-in player, or null when nobody is signed in. */
export async function fetchMe(): Promise<Me | null> {
  const response = await fetch("/api/me", { cache: "no-store" });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error(`GET /api/me: ${response.status}`);
  return response.json();
}

export async function saveObserverName(
  observerName: string,
): Promise<{ ok: boolean }> {
  const response = await fetch("/api/me", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ display_name: observerName }),
  });
  return { ok: response.ok };
}

export async function logOut() {
  await fetch("/api/auth/logout", { method: "POST" });
}
