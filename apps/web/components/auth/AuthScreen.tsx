"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type FormEvent,
  type ReactNode,
} from "react";
import { z } from "zod";
import { Button, ButtonLink } from "@/components/Button";
import { LogbookCard } from "@/components/LogbookCard";
import { StarrySky } from "@/components/scenes/StarrySky";
import * as account from "@/lib/auth";
import * as auth from "@/lib/auth.mock";
import { passwordStars, textStars } from "@/lib/constellation";
import { AUTH, isSkipKey, prefersReducedMotion } from "@/lib/motion";
import { SURVEY } from "@/lib/sample";
import { ConstellationSky, type Phase } from "./ConstellationSky";

export type AuthMode = "login" | "register";

const EMPTY = { name: "", email: "", password: "", confirm: "" };
const NO_MATCH = "Those details don’t match our charts.";
const UNREACHABLE = "The stargazing isn’t answering. Try again.";
const NAME_FIRST = "Name your star first: the sky needs something to call you.";
const GOOGLE_FAILED =
  "Google didn’t sign you in. Try again, or pick another account.";

const password = z.string().min(1, "A password keeps your sky yours.");
const SCHEMAS = {
  login: z.object({
    name: z
      .string()
      .trim()
      .min(1, "Your observer name redraws your constellation."),
    password,
  }),
  register: z
    .object({
      name: z.string().trim().min(1, NAME_FIRST),
      email: z.email("An email, so the stargazing can reach you."),
      password,
      confirm: z.string(),
    })
    .refine(
      (v) => v.password === v.confirm,
      "The two passwords don’t line up yet.",
    ),
};

class Cancelled extends Error {}

/** Log in and register. The fields are the player's logbook; the sky draws what they type. */
export function AuthScreen({ initialMode }: { initialMode: AuthMode }) {
  const [mode, setMode] = useState(initialMode);
  const [phase, setPhase] = useState<Phase>("idle");
  const [values, setValues] = useState(EMPTY);
  const [error, setError] = useState("");
  /** Set after a first Google sign-in, while the player names their star. */
  const [naming, setNaming] = useState<string | null>(null);
  const [forgot, setForgot] = useState(false);
  // Bumped to abandon a sequence in flight: switching tabs, going back, leaving the page.
  const run = useRef(0);
  // Set when the API has just sent the player back from Google (/login?google=…). Read once, so
  // React's development double-mount replays the same return instead of losing it.
  const [googleReturn] = useState(() =>
    typeof window === "undefined"
      ? null
      : account.googleReturn(window.location.search),
  );

  useEffect(() => () => void run.current++, []);

  // Once the server has said yes, any key or click skips the rest of the celebration.
  const celebrating = ["recognise", "collapse", "ignite", "rekindle"].includes(
    phase,
  );
  useEffect(() => {
    if (!celebrating) return;
    const skip = () => {
      run.current++;
      setPhase("done");
    };
    const onKey = (e: KeyboardEvent) => {
      if (!isSkipKey(e)) return;
      e.preventDefault();
      skip();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", skip);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", skip);
    };
  }, [celebrating]);

  const registering = mode === "register";
  const done = phase === "done";
  const busy = phase !== "idle" && !done;
  const matches = values.password !== "" && values.confirm === values.password;

  function reset(next: AuthMode = mode) {
    run.current++;
    setMode(next);
    setPhase("idle");
    setNaming(null);
    setError("");
    setForgot(false);
  }

  function switchTo(next: AuthMode) {
    reset(next);
    // Keeps the address honest without remounting, so what's typed stays.
    window.history.replaceState(null, "", `/${next}`);
  }

  function edit(field: keyof typeof EMPTY, value: string) {
    setValues((v) => ({ ...v, [field]: value }));
    setError("");
  }

  /** Runs one sequence; every step gives up if a newer one has started. */
  async function sequence(
    steps: (
      wait: <T>(work: Promise<T>) => Promise<T>,
      pause: (ms: number) => Promise<void>,
    ) => Promise<void>,
  ) {
    const id = ++run.current;
    const wait = async <T,>(work: Promise<T>) => {
      const value = await work;
      if (id !== run.current) throw new Cancelled();
      return value;
    };
    const pause = (ms: number) =>
      wait(new Promise<void>((resolve) => setTimeout(resolve, ms)));
    setError("");
    setForgot(false);
    try {
      await steps(wait, pause);
    } catch (e) {
      if (e instanceof Cancelled || id !== run.current) return;
      setPhase("idle");
      setError(UNREACHABLE);
    }
  }

  async function celebrate(as: AuthMode, pause: (ms: number) => Promise<void>) {
    if (!prefersReducedMotion()) {
      if (as === "login") {
        setPhase("recognise");
        await pause(AUTH.recognise);
      }
      setPhase("collapse");
      await pause(AUTH.collapse);
      setPhase(as === "register" ? "ignite" : "rekindle");
      await pause(as === "register" ? AUTH.ignite : AUTH.rekindle);
    }
    setPhase("done");
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const parsed = SCHEMAS[mode].safeParse(values);
    if (!parsed.success) return setError(parsed.error.issues[0].message);

    sequence(async (wait, pause) => {
      setPhase("verifying");
      const details = {
        observerName: values.name.trim(),
        password: values.password,
      };
      const result = await wait(
        registering
          ? auth.register({ ...details, email: values.email })
          : auth.logIn(details),
      );
      if (result.ok) return celebrate(mode, pause);
      // The same message whether the name is unknown or the password is wrong.
      if (!prefersReducedMotion()) {
        setPhase("failed");
        await pause(AUTH.failed);
      }
      setPhase("idle");
      setError(NO_MATCH);
    });
  }

  /** Leaves for Google; the API brings the player back here with ?google=… */
  function google() {
    run.current++;
    setValues(EMPTY);
    setError("");
    setForgot(false);
    setPhase("google");
    account.startGoogleSignIn();
  }

  // Pressing Back on Google's page can restore this one from the cache, still "Connecting…".
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      run.current++;
      setPhase("idle");
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  // Back from Google: a new player names their star, a returning one is welcomed back.
  useEffect(() => {
    if (!googleReturn) return;
    // Tidy the address, so a reload doesn't replay the return.
    window.history.replaceState(null, "", window.location.pathname);
    if (googleReturn === "failed") return setError(GOOGLE_FAILED);
    sequence(async (wait, pause) => {
      setPhase("google");
      const me = await wait(account.fetchMe());
      if (!me) throw new Error("No session after Google");
      const name = me.display_name;
      if (name === null) {
        setNaming(me.email ?? "");
        setPhase("idle");
        return;
      }
      if (prefersReducedMotion()) {
        setValues({ ...EMPTY, name });
      } else {
        setPhase("drawing");
        for (let i = 1; i <= name.length; i++) {
          setValues({ ...EMPTY, name: name.slice(0, i) });
          await pause(AUTH.letter);
        }
        await pause(AUTH.drawn);
      }
      await celebrate("login", pause);
    });
    // Runs once, on arrival.
  }, [googleReturn]);

  function submitName(e: FormEvent) {
    e.preventDefault();
    const name = values.name.trim();
    if (!name) return setError(NAME_FIRST);
    sequence(async (wait, pause) => {
      setPhase("verifying");
      const result = await wait(account.saveObserverName(name));
      if (!result.ok) throw new Error("name not saved");
      await celebrate("register", pause);
    });
  }

  const name = values.name.trim();
  const constellation = textStars("name", values.name).length;
  const stars =
    constellation +
    (registering && naming === null
      ? textStars("email", values.email).length
      : 0) +
    passwordStars(values.password.length).length +
    (registering ? values.confirm.length : 0);

  // A Google sign-up is a registration, whichever tab it started from: Google always brings the
  // player back to /login.
  const starting = registering || naming !== null;

  const caption = {
    idle: stars
      ? `${stars} stars lit${constellation > 1 ? ` · ${constellation} in your constellation` : ""}`
      : "",
    google: "waiting for Google…",
    drawing: "redrawing your constellation…",
    verifying: "checking the charts…",
    failed: "no match in our charts",
    recognise: "constellation recognised",
    collapse: starting
      ? "gravity takes over…"
      : "drawing your star back together…",
    ignite: "fusion ignites",
    rekindle: "your star rekindles",
    done: starting
      ? "a new star in the survey"
      : "your star, exactly where you left it",
  }[phase];

  const title = done
    ? starting
      ? "A star is born."
      : "Welcome back."
    : phase === "google"
      ? "Connecting…"
      : naming !== null
        ? "Name your star"
        : registering
          ? "Light your first star"
          : "Return to your sky";

  const alert = error && (
    <p role="alert" className="num-sm m-0 text-paper-accent">
      {error}
    </p>
  );

  return (
    <div className="relative flex min-h-[max(100dvh,560px)] items-center overflow-hidden">
      <StarrySky faint />
      <div className="relative flex w-full flex-wrap items-center justify-center gap-12 px-4 py-[clamp(12px,4vh,40px)] md:px-12">
        <section
          aria-label="Your sky"
          className="flex max-w-[min(600px,calc(100dvh-96px))] flex-[1_1_320px] flex-col items-center gap-4"
        >
          <ConstellationSky
            phase={phase}
            registering={starting}
            name={values.name}
            email={registering && naming === null ? values.email : ""}
            password={values.password}
            confirm={registering ? values.confirm : ""}
          />
          <p
            aria-live="polite"
            className="label m-0 min-h-5 text-center text-ink-faint"
          >
            {caption}
          </p>
        </section>

        <LogbookCard
          as="section"
          tilt={-1}
          className="z-1 relative flex w-105 max-w-full flex-col gap-[clamp(8px,2vh,16px)] px-8 py-[clamp(16px,3vh,28px)] [--rule:36px]"
        >
          <div>
            <p className="label m-0 text-paper-label">
              Redshift - the nightly sky survey
            </p>
            <h1 className="title m-0 mt-1">{title}</h1>
          </div>

          {done ? (
            <div className="auth-in flex flex-col gap-4">
              <p className="lede m-0 font-serif italic">
                {starting
                  ? `Welcome, ${name}. Your constellation is charted. Tonight you begin as a stellar nebula; every rare answer adds mass.`
                  : `Welcome back, ${name}. The sky remembered your constellation, and your star is exactly where you left it.`}
              </p>
              <dl className="num-sm m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                <dt className="text-paper-label">constellation</dt>
                <dd className="m-0">
                  the {name.split(/\s+/)[0]} · {constellation} stars
                </dd>
                <dt className="text-paper-label">your star</dt>
                <dd className="m-0">
                  {starting
                    ? "stellar nebula · 1 M☉"
                    : `main sequence · ${SURVEY.nightsObserved} nights observed`}
                </dd>
              </dl>
              <ButtonLink href="/" surface="paper" size="lg" autoFocus>
                Back to the telescope {"->"}
              </ButtonLink>
            </div>
          ) : phase === "google" ? (
            <div role="status" className="auth-in flex flex-col gap-2">
              <p className="lede m-0 font-serif italic">
                Waiting for Google to confirm your account…
              </p>
              <p className="num-sm m-0 text-paper-ink-muted">
                Your sky stays still until Google says yes.
              </p>
            </div>
          ) : naming !== null ? (
            <div className="auth-in flex flex-col gap-4">
              <p role="status" className="num-sm m-0 text-paper-label">
                ✓ You’re signed in with Google
                {naming && (
                  <>
                    {" "}
                    as <strong className="text-paper-ink">{naming}</strong>
                  </>
                )}
                .
              </p>
              <p className="lede m-0 font-serif italic">
                One last step: name your star. It’s what the sky, and other
                observers, will call you. You only do this once.
              </p>
              <form
                onSubmit={submitName}
                noValidate
                className="flex flex-col gap-4"
              >
                <Field
                  id="observer"
                  label="Observer name · draws your constellation"
                  autoComplete="nickname"
                  placeholder="what the sky calls you"
                  value={values.name}
                  onChange={(e) => edit("name", e.target.value)}
                  disabled={busy}
                  autoFocus
                />
                {alert}
                <Button type="submit" surface="paper" size="lg" disabled={busy}>
                  Ignite my star
                </Button>
              </form>
              <TextButton
                onClick={() => {
                  setValues(EMPTY);
                  setPhase("google");
                  account.logOut().finally(account.startGoogleSignIn);
                }}
                disabled={busy}
              >
                Not you? Use another account
              </TextButton>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div
                role="group"
                aria-label="Account"
                className="flex border-b-2 border-paper-ink"
              >
                {(["login", "register"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    aria-pressed={mode === tab}
                    onClick={() => switchTo(tab)}
                    className="label -mb-0.5 h-11 flex-1 cursor-pointer border-b-4 border-transparent aria-pressed:border-accent"
                  >
                    {tab === "login" ? "Log in" : "Register"}
                  </button>
                ))}
              </div>

              <form
                onSubmit={submit}
                noValidate
                className="flex flex-col gap-3"
              >
                <Field
                  id="observer"
                  label={`Observer name · ${registering ? "draws" : "redraws"} your constellation`}
                  autoComplete="username"
                  placeholder="what the sky calls you"
                  value={values.name}
                  onChange={(e) => edit("name", e.target.value)}
                  disabled={busy}
                />
                {registering && (
                  <Field
                    id="email"
                    label="Email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@somewhere.net"
                    value={values.email}
                    onChange={(e) => edit("email", e.target.value)}
                    disabled={busy}
                  />
                )}
                <Field
                  id="password"
                  label="Password"
                  type="password"
                  autoComplete={
                    registering ? "new-password" : "current-password"
                  }
                  placeholder="kept dark"
                  value={values.password}
                  onChange={(e) => edit("password", e.target.value)}
                  disabled={busy}
                />
                {registering && (
                  <Field
                    id="confirm"
                    label="Confirm password · matching stars align"
                    type="password"
                    autoComplete="new-password"
                    placeholder="once more"
                    aria-describedby="confirm-status"
                    aria-invalid={values.confirm !== "" && !matches}
                    value={values.confirm}
                    onChange={(e) => edit("confirm", e.target.value)}
                    disabled={busy}
                  >
                    <p
                      id="confirm-status"
                      aria-live="polite"
                      className={`num-sm m-0 min-h-5 ${matches ? "text-paper-label" : "text-paper-accent"}`}
                    >
                      {values.confirm !== "" &&
                        (matches
                          ? "Passwords match"
                          : "Doesn’t match the password yet")}
                    </p>
                  </Field>
                )}
                {alert}
                <Button type="submit" surface="paper" size="lg" disabled={busy}>
                  {registering ? "Ignite my star" : "Find my star"}
                </Button>
              </form>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <Button
                  variant="secondary"
                  surface="paper"
                  onClick={google}
                  disabled={busy}
                >
                  Continue with Google
                </Button>
                {registering ? (
                  <TextButton onClick={() => switchTo("login")} disabled={busy}>
                    Already observing? Log in
                  </TextButton>
                ) : (
                  <TextButton onClick={() => setForgot(true)} disabled={busy}>
                    Forgot password?
                  </TextButton>
                )}
              </div>
              {forgot && (
                <p role="status" className="num-sm m-0 text-paper-ink-muted">
                  Password reset arrives with real accounts.
                </p>
              )}
            </div>
          )}

          {!done && (
            <p className="num-xs m-0 border-t border-paper-ink/20 pt-2 text-paper-ink-muted">
              We keep very little about you.{" "}
              <Link
                href="/privacy"
                className="text-paper-ink underline underline-offset-4 hover:text-paper-accent"
              >
                Privacy policy
              </Link>
            </p>
          )}
        </LogbookCard>
      </div>
    </div>
  );
}

function Field({
  id,
  label,
  children,
  ...props
}: ComponentProps<"input"> & {
  id: string;
  label: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <label htmlFor={id} className="num-xs text-paper-label">
        {label}
      </label>
      <input id={id} className="paper-field" {...props} />
      {children}
    </div>
  );
}

function TextButton(props: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className="num-sm h-11 cursor-pointer self-start text-paper-accent underline underline-offset-4 disabled:opacity-40"
      {...props}
    />
  );
}
