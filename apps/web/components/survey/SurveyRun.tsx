"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ButtonLink } from "@/components/Button";
import { GameScreen } from "@/components/GameScreen";
import { SkyBackdrop } from "@/components/scenes/SkyBackdrop";
import { TARGETS_PER_SURVEY } from "@/lib/format";
import { DIVE, isSkipKey, prefersReducedMotion } from "@/lib/motion";
import type { Prompt } from "@/lib/survey";
import {
  fromRun,
  fromScored,
  retryNotice,
  SurveyError,
  surveyApi,
  toPrompt,
  type SurveyApi,
  type SurveyResult,
  type Target,
  type KeptKeepsakeStep,
} from "@/lib/survey";
import { EyepieceView } from "./EyepieceView";
import { RecapView } from "./RecapView";

type Step =
  | { kind: "loading" }
  | { kind: "message"; text: string }
  | { kind: "target"; target: number }
  | { kind: "diving" }
  | { kind: "reveal"; target: number }
  | { kind: "recap" };

/** The open target. `deadline` is on the browser's clock (performance.now()). */
type Open = {
  id: number;
  position: number;
  secondsLeft: number;
  deadline: number;
};
type Notice = { text: string; suggestion: string | null };

const NO_PROMPT: Prompt = { lead: "", emphasis: "" };

/**
 * Tonight's survey on one page, like the rest of the game: every step (target, diving in,
 * reveal, next target, recap) is a state change here, not a new URL. The sky stays
 * mounted from start to recap (see EyepieceView), so the dive carries on from one target to the
 * next.
 *
 * The server runs the clock: /next opens a target and starts its 25 seconds, /answer scores it.
 * A reload picks the run up where it was, with the timer still running.
 */
export function SurveyRun({ api = surveyApi }: { api?: SurveyApi }) {
  const [step, setStep] = useState<Step>({ kind: "loading" });
  const [number, setNumber] = useState(0);
  const [prompts, setPrompts] = useState<Record<number, Prompt>>({});
  const [results, setResults] = useState<SurveyResult[]>([]);
  const [kept, setKept] = useState<KeptKeepsakeStep[]>([]);
  const [open, setOpen] = useState<Open | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [sending, setSending] = useState(false);
  const busy = useRef(false);
  // What's typed right now, sent as it is when the time runs out.
  const typed = useRef("");

  const fail = useCallback((e: unknown) => {
    busy.current = false;
    const text =
      e instanceof SurveyError && e.status === 404
        ? "No survey tonight yet. The sky opens at midnight, Romanian time."
        : "We lost the signal. Reload the page to try again.";
    setStep({ kind: "message", text });
  }, []);

  const opened = useCallback((t: Target) => {
    setPrompts((p) => ({ ...p, [t.position]: toPrompt(t.text) }));
    setOpen({
      id: t.prompt_id,
      position: t.position,
      secondsLeft: t.seconds_left,
      deadline: performance.now() + t.seconds_left * 1000,
    });
    setNotice(null);
    typed.current = "";
    setStep({ kind: "target", target: t.position });
  }, []);

  const openNext = useCallback(async () => {
    try {
      opened(await api.next());
    } catch (e) {
      // 409: the run is already over (another tab finished it).
      if (e instanceof SurveyError && e.status === 409)
        setStep({ kind: "recap" });
      else fail(e);
    } finally {
      busy.current = false;
    }
  }, [api, fail, opened]);

  // Pick up tonight's run: from the start, part-way through, or at the recap.
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const today = await api.today();
        if (!live) return;
        setNumber(today.number);
        const done = today.run?.results ?? [];
        setResults(done.map(fromRun));
        setPrompts(
          Object.fromEntries(done.map((r) => [r.position, toPrompt(r.prompt)])),
        );
        if (today.run?.finished) setStep({ kind: "recap" });
        else await openNext();
      } catch (e) {
        if (live) fail(e);
      }
    })();
    return () => {
      live = false;
    };
  }, [api, fail, openNext]);

  const submit = useCallback(
    async (text: string, final = false) => {
      if (!open || busy.current) return;
      busy.current = true;
      setSending(true);
      try {
        const scored = await api.answer(open.id, text, final);
        if (scored.status === "retry") {
          // It didn't land and there's time left: say so and let them try again.
          setNotice(retryNotice(scored));
          return;
        }
        setNotice(null);
        if (scored.kept?.length) setKept(scored.kept);
        setResults((r) => {
          const next = [...r];
          next[scored.position - 1] = fromScored(scored, text);
          return next;
        });
        setOpen(null);
        setStep(
          scored.position === 1
            ? { kind: "diving" }
            : { kind: "reveal", target: scored.position },
        );
      } catch (e) {
        // 409: the server already closed this target (it timed out): move on.
        if (e instanceof SurveyError && e.status === 409) {
          busy.current = false;
          await openNext();
        } else fail(e);
      } finally {
        busy.current = false;
        setSending(false);
      }
    },
    [api, fail, open, openNext],
  );

  // Time's up: send what's typed as the final answer. The server decides; empty is a miss.
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(
      () => {
        busy.current = false;
        void submit(typed.current, true);
      },
      Math.max(0, open.deadline - performance.now()),
    );
    return () => window.clearTimeout(timer);
  }, [open, submit]);

  function next() {
    if (step.kind !== "reveal" || busy.current) return;
    if (step.target >= TARGETS_PER_SURVEY) {
      setStep({ kind: "recap" });
      return;
    }
    busy.current = true;
    void openNext();
  }

  // The dive into the eyepiece, then the first reveal. Any key skips it. Under reduced motion
  // it goes straight on.
  useEffect(() => {
    if (step.kind !== "diving") return;
    const reveal = () => setStep({ kind: "reveal", target: 1 });
    const timer = window.setTimeout(
      reveal,
      prefersReducedMotion() ? 0 : DIVE.ms,
    );
    const onKey = (e: KeyboardEvent) => {
      if (!isSkipKey(e)) return;
      e.preventDefault();
      reveal();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [step]);

  // New step, new view: move the page back to the top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step.kind]);

  const pointsThrough = (n: number) =>
    results.slice(0, n).reduce((sum, r) => sum + (r?.points ?? 0), 0);

  if (step.kind === "message")
    return (
      <GameScreen>
        <SkyBackdrop />
        <div className="z-1 relative flex min-h-dvh flex-col items-center justify-center gap-6 px-4 text-center">
          <p className="lede m-0 font-serif" role="status">
            {step.text}
          </p>
          <ButtonLink href="/" variant="secondary">
            Back to the observatory
          </ButtonLink>
        </div>
      </GameScreen>
    );

  if (step.kind === "recap")
    return (
      <RecapView
        number={number}
        results={results.filter(Boolean)}
        kept={kept}
        api={api}
      />
    );

  // Every other step is the same element in the same place, so the sky stays mounted.
  if (step.kind === "reveal")
    return (
      <EyepieceView
        kind="reveal"
        number={number}
        target={step.target}
        prompt={prompts[step.target]}
        result={results[step.target - 1]}
        total={pointsThrough(step.target)}
        onNext={next}
      />
    );

  // While tonight's survey loads, the telescope scene is already playing; the card comes in
  // when the first target arrives, without the scene starting over.
  const target = step.kind === "target" ? step.target : 1;
  return (
    <EyepieceView
      kind="target"
      diving={step.kind === "diving"}
      waiting={step.kind === "loading"}
      target={{
        number,
        target,
        prompt: prompts[target] ?? NO_PROMPT,
        done: results.slice(0, target - 1).map((r) => r?.tier ?? null),
        pointsSoFar: pointsThrough(target - 1),
        secondsLeft:
          open?.position === target ? Math.ceil(open.secondsLeft) : 0,
        initialValue: "",
        onAnswer: (text) => void submit(text),
        onType: (text) => {
          typed.current = text;
        },
        notice: notice ?? undefined,
        sending,
      }}
    />
  );
}
