import "server-only";
import { cookies } from "next/headers";
import { apiUrl } from "./api.server";
import { SESSION_COOKIE, type Me } from "./auth";
import type { KeptKeepsake } from "./keepsakes";

/**
 * GET from the API as the signed-in player, forwarding their session cookie. Null when nobody is
 * signed in, or when the API can't be reached: a page should still render, signed out.
 */
async function getAsPlayer<T>(path: string): Promise<T | null> {
  const session = (await cookies()).get(SESSION_COOKIE);
  if (!session) return null;
  try {
    const response = await fetch(apiUrl(path), {
      headers: { cookie: `${SESSION_COOKIE}=${session.value}` },
      cache: "no-store",
    });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

/** The signed-in player, for Server Components. */
export const getMe = () => getAsPlayer<Me>("/api/me");

/** What the signed-in player has kept. */
export const getMyKeepsakes = () =>
  getAsPlayer<KeptKeepsake[]>("/api/me/keepsakes");
