// MOCK: stands in for the auth API until accounts exist. Nothing is stored or sent anywhere.
// Replace these functions with calls to FastAPI (through packages/api-client); the screen only
// depends on their signatures.

export type AuthResult = { ok: true } | { ok: false };

export type GoogleResult = {
  email: string;
  /** Null on a first sign-in: the player still has to name their star. */
  observerName: string | null;
};

const CHECK_MS = 900;
const GOOGLE_MS = 1100;

const after = <T>(ms: number, value: T) =>
  new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));

/** Try the password "wrong" to see the failure state. */
const check = (password: string) =>
  after<AuthResult>(CHECK_MS, { ok: password !== "wrong" });

export function logIn(details: { observerName: string; password: string }) {
  return check(details.password);
}

export function register(details: {
  observerName: string;
  email: string;
  password: string;
}) {
  return check(details.password);
}

/** The real server decides from the Google account; here the open tab does. */
export function signInWithGoogle(intent: "login" | "register") {
  return after<GoogleResult>(GOOGLE_MS, {
    email: "mira.o@gmail.com",
    observerName: intent === "login" ? "Mira Okonkwo" : null,
  });
}

export function saveObserverName(observerName: string) {
  return after<AuthResult>(700, { ok: observerName.length > 0 });
}
