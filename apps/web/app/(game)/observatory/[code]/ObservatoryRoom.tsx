"use client";

import { useCallback, useEffect, useState } from "react";
import { AnswerInput } from "@/components/AnswerInput";
import { Button, ButtonLink } from "@/components/Button";
import { LogbookCard } from "@/components/LogbookCard";
import { ObservatoryScreen } from "@/components/multiplayer/ObservatoryScreen";
import { PlayerStar } from "@/components/multiplayer/PlayerStar";
import {
  PHASE_ORDER,
  PHASES,
  ROUNDS,
  SEATS,
  type PhaseId,
} from "@/lib/multiplayer-sample";
import { isSkipKey } from "@/lib/motion";

/**
 * One observatory (a party). Everything happens on this page: every player keeps their seat
 * and the phases (lobby, round, reveal, supernova, remnants, merger) change the sky in place.
 *
 * Preview wiring: phases come from sample data and advance on a timer or a key. Live games
 * replace setPhase with messages from the observatory WebSocket.
 */
export function ObservatoryRoom({ code }: { code: string }) {
  const [phaseId, setPhaseId] = useState<PhaseId>("lobby");
  const [copied, setCopied] = useState(false);
  const phase = PHASES[phaseId];
  const next = useCallback(
    () =>
      setPhaseId(
        (p) =>
          PHASE_ORDER[
            Math.min(PHASE_ORDER.indexOf(p) + 1, PHASE_ORDER.length - 1)
          ],
      ),
    [],
  );

  // Result phases hold for a moment, then move on. Any key skips ahead (not a held key, Tab or
  // shortcuts).
  useEffect(() => {
    if (!phase.holdMs) return;
    const timer = window.setTimeout(next, phase.holdMs);
    const onKey = (e: KeyboardEvent) => {
      if (!isSkipKey(e)) return;
      next();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [phase.holdMs, next]);

  const seatOf = (name: string) => SEATS.find((s) => s.name === name);
  const winner = SEATS.find(
    (s) =>
      phase.stars[s.name].tone === "lead" && !phase.stars[s.name].swallowedBy,
  );

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <ObservatoryScreen
      phaseKey={phaseId}
      overline={phase.overline(code)}
      title={phase.title}
      sub={phase.sub}
      rings={phase.rings}
      ringsAt={
        phase.rings === "merger" && winner
          ? { x: winner.x, y: winner.y }
          : undefined
      }
      glow={phase.glow}
      field={
        <ul className="player-field relative z-10 m-0 list-none p-0">
          {SEATS.map((seat) => {
            const star = phase.stars[seat.name];
            return (
              <PlayerStar
                key={seat.name}
                seat={seat}
                star={star}
                eatenBy={
                  star.swallowedBy ? seatOf(star.swallowedBy) : undefined
                }
                growDelayMs={phaseId === "merger" && seat === winner ? 1500 : 0}
              />
            );
          })}
        </ul>
      }
    >
      {/* The final card waits for the swallow, so the result doesn't arrive before the event. */}
      <div
        key={`card-${phaseId}`}
        className={phaseId === "merger" ? "after-swallow" : "swap-in"}
      >
        {phaseId === "lobby" && (
          <div className="relative z-10 px-4 pb-10 md:absolute md:bottom-9 md:left-10 md:p-0">
            <LogbookCard
              tilt={-1.5}
              className="flex w-85 max-w-full flex-col gap-1.5 px-6 pt-5 pb-5 [--rule:36px]"
            >
              <p className="label m-0 text-paper-label">Observatory code</p>
              <p className="m-0 font-serif text-[56px] leading-[56px] tracking-[0.08em]">
                {code}
              </p>
              <p className="num-xs m-0 leading-9 text-paper-ink-muted">
                {ROUNDS} rounds · your signature: moon
              </p>
              <div className="flex flex-wrap gap-2.5">
                <Button surface="paper" onClick={next}>
                  Begin observing →
                </Button>
                <Button
                  surface="paper"
                  variant="secondary"
                  onClick={copyInvite}
                >
                  {copied ? "Link copied" : "Copy invite"}
                </Button>
              </div>
            </LogbookCard>
          </div>
        )}

        {phaseId === "round" && (
          <div className="relative z-10 flex justify-end px-4 pb-10 md:absolute md:right-10 md:bottom-9 md:p-0">
            <AnswerInput
              label="Your observation"
              secondsLeft={12}
              status="2 of 6 logged"
              initialValue="Hyo"
              submitLabel="Log it ↵"
              onSubmit={next}
            />
          </div>
        )}

        {phaseId === "reveal" && (
          <div className="relative z-10 px-4 pb-10 md:absolute md:bottom-7 md:left-1/2 md:w-190 md:-translate-x-1/2 md:p-0">
            <div className="num-sm shadow-paper flex flex-wrap justify-between gap-x-6 gap-y-2 border border-sky-1 bg-paper px-6 py-3.5 text-paper-ink">
              <span>
                <strong className="font-medium text-paper-accent">
                  Rarest
                </strong>{" "}
                · Hyoid, only you
              </span>
              <span>
                <strong className="font-medium text-paper-label">
                  In the blast
                </strong>{" "}
                · Femur ×2 (equal), Skull · −2 M☉ each
              </span>
            </div>
          </div>
        )}

        {phaseId === "merger" && (
          <div className="relative z-10 px-4 pb-10 md:absolute md:right-10 md:bottom-9 md:p-0">
            <LogbookCard
              tilt={1.5}
              className="flex w-85 max-w-full flex-col gap-2 px-6 pt-5 pb-5"
            >
              <p className="label m-0 text-paper-label">Final sky · {code}</p>
              <p className="m-0 font-serif text-[32px] leading-9">
                1st · <em>black hole</em>, 45 M☉
              </p>
              <div className="flex flex-wrap gap-2.5 pt-1">
                <Button surface="paper" onClick={() => setPhaseId("lobby")}>
                  Play again
                </Button>
                <ButtonLink
                  href="/observatory"
                  surface="paper"
                  variant="secondary"
                >
                  Leave
                </ButtonLink>
              </div>
            </LogbookCard>
          </div>
        )}
      </div>
    </ObservatoryScreen>
  );
}
