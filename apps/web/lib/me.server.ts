import "server-only";
import { cookies } from "next/headers";
import { apiUrl } from "./api.server";
import { SESSION_COOKIE, type Me } from "./auth";
import type { KeptKeepsake } from "./keepsakes";
import type { Today } from "./survey";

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
    if (response.ok) return await response.json();
    // 401 is an expired or ended session. Anything else is the API failing, and the page will
    // look signed out although the player isn't: say so in the logs.
    if (response.status !== 401)
      console.error(`GET ${path} as player: ${response.status}`);
    return null;
  } catch (error) {
    console.error(`GET ${path} as player: API unreachable`, error);
    return null;
  }
}

/** The signed-in player, for Server Components. */
export const getMe = () => getAsPlayer<Me>("/api/me");

/** What the signed-in player has kept. */
export const getMyKeepsakes = () =>
  getAsPlayer<KeptKeepsake[]>("/api/me/keepsakes");

/**
 * Tonight's survey: its number and date, and the player's progress when they have a session.
 * Null when there's no survey tonight or the API can't be reached.
 */
export async function getToday(): Promise<Today | null> {
  const session = (await cookies()).get(SESSION_COOKIE);
  try {
    const response = await fetch(apiUrl("/api/days/today"), {
      headers: session ? { cookie: `${SESSION_COOKIE}=${session.value}` } : {},
      cache: "no-store",
    });
    if (response.ok) return await response.json();
    if (response.status !== 404)
      console.error(`GET /api/days/today: ${response.status}`);
    return null;
  } catch (error) {
    console.error("GET /api/days/today: API unreachable", error);
    return null;
  }
}
