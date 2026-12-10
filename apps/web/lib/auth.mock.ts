// MOCK: name-and-password accounts, which don't exist yet (Google sign-in is real: lib/auth.ts).
// Nothing is stored or sent anywhere. The screen only depends on these signatures.

export type AuthResult = { ok: true } | { ok: false };

const CHECK_MS = 900;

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
