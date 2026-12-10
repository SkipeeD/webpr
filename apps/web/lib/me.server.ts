import "server-only";
import { cookies } from "next/headers";
import { apiUrl } from "./api.server";
import { SESSION_COOKIE, type Me } from "./auth";

/**
 * The signed-in player, for Server Components. Forwards the session cookie to the API. Null when
 * nobody is signed in, or when the API can't be reached: a page should still render signed out.
 */
export async function getMe(): Promise<Me | null> {
  const session = (await cookies()).get(SESSION_COOKIE);
  if (!session) return null;
  try {
    const response = await fetch(apiUrl("/api/me"), {
      headers: { cookie: `${SESSION_COOKIE}=${session.value}` },
      cache: "no-store",
    });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}
