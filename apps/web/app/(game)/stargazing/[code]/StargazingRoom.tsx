"use client";

import { useState, type FormEvent } from "react";
import { AnswerInput } from "@/components/AnswerInput";
import { Button, ButtonLink } from "@/components/Button";
import { LogbookCard } from "@/components/LogbookCard";
import { PlayerStar } from "@/components/multiplayer/PlayerStar";
import { StargazingScreen } from "@/components/multiplayer/StargazingScreen";
import { useInBrowser } from "@/lib/browser";
import type { RejectReason } from "@/lib/room-protocol";
import { stargazingView } from "@/lib/stargazing";
import { useRoom } from "@/lib/useRoom";

const NAME_KEY = "redshift:player-name";

const REFUSED: Record<RejectReason, string> = {
  "not-your-turn": "Not your turn yet",
  empty: "Write something first",
  taken: "Already said. Try another",
  unknown: "Not on our charts. Try another",
  unavailable: "Couldn't reach the sky. Try again",
};

/**
 * One stargazing (a party). Every player keeps their seat and the phases (lobby, round, reveal…)
 * change the sky in place. The state lives in the room server (apps/rooms): this page only draws
 * it and sends what the player does.
 */
export function StargazingRoom({ code }: { code: string }) {
  const inBrowser = useInBrowser();
  const [chosen, setChosen] = useState<string | null>(null);
  const name = chosen ?? (inBrowser ? sessionStorage.getItem(NAME_KEY) : null);
  const room = useRoom(code, name);
  const [copied, setCopied] = useState(false);
  const { snapshot } = room;

  function pickName(picked: string) {
    sessionStorage.setItem(NAME_KEY, picked);
    setChosen(picked);
  }

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  // Before there is anything to draw: a name to ask for, a connection to wait for.
  if (!room.configured) {
    return (
      <Notice code={code}>
        The room server isn’t set up (NEXT_PUBLIC_ROOMS_URL).
      </Notice>
    );
  }
  if (!name) {
    return (
      <Notice code={code}>
        <NameCard onPick={pickName} />
      </Notice>
    );
  }
  if (!snapshot) {
    return (
      <Notice code={code}>
        {room.status === "closed"
          ? "Reconnecting to the sky…"
          : "Joining the sky…"}
      </Notice>
    );
  }

  const view = stargazingView(snapshot, room.me?.id ?? null, code);
  const { phase, players, answers, loserId } = snapshot;
  const loser = players.find((p) => p.id === loserId);

  return (
    <StargazingScreen
      phaseKey={phase}
      overline={view.overline}
      title={view.title}
      sub={view.sub}
      field={
        <ul className="player-field pointer-events-none relative z-10 m-0 list-none p-0">
          {view.seated.map(({ player, seat, star }) => (
            <PlayerStar key={player.id} seat={seat} star={star} />
          ))}
        </ul>
      }
    >
      <div key={`card-${phase}`} className="sky-dock swap-in">
        {phase === "lobby" && (
          <div className="sky-wide:absolute sky-wide:bottom-9 sky-wide:left-10 sky-wide:p-0 relative z-10 flex justify-center px-3 pb-3">
            <LogbookCard
              tilt={-1.5}
              className="flex w-85 max-w-full flex-col gap-1 px-5 pt-4 pb-4 [--rule:36px] md:gap-1.5 md:px-6 md:pt-5 md:pb-5"
            >
              <p className="label m-0 text-paper-label">Stargazing code</p>
              <p className="m-0 font-serif text-[40px] leading-10 tracking-[0.08em] md:text-[56px] md:leading-[56px]">
                {code}
              </p>
              <p className="num-xs m-0 leading-9 text-paper-ink-muted">
                {room.rejected
                  ? REFUSED[room.rejected]
                  : players.length < 2
                  ? "waiting for someone to join"
                  : `${players.length} here · anyone can begin`}
              </p>
              <div className="flex flex-wrap gap-2.5">
                <Button
                  surface="paper"
                  onClick={room.start}
                  disabled={players.length < 2 || !room.me}
                >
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

        {phase === "round" && (
          <div className="sky-wide:absolute sky-wide:right-10 sky-wide:bottom-9 sky-wide:p-0 relative z-10 flex justify-center px-3 pb-3">
            {room.myTurn ? (
              // Keyed by the answer count: a new turn starts with an empty box and a fresh clock,
              // while a refused answer keeps what was typed.
              <MyTurn
                key={answers.length}
                secondsLeft={room.secondsLeft ?? 25}
                status={
                  room.rejected
                    ? REFUSED[room.rejected]
                    : `${answers.length} named · no repeats`
                }
                onChange={room.typing}
                onSubmit={room.submit}
              />
            ) : (
              <LogbookCard
                tone="info"
                tilt={1.5}
                className="flex w-72 max-w-full flex-col gap-1 px-6 py-5"
              >
                <p className="label m-0 text-paper-label">Round</p>
                <p className="m-0 font-serif text-[28px] leading-8">
                  {room.current?.name ?? "Someone"} is writing
                </p>
                <p className="num-xs m-0 text-paper-ink-muted">
                  {room.secondsLeft ?? 0}s on their clock
                </p>
              </LogbookCard>
            )}
          </div>
        )}

        {phase === "reveal" && (
          <div className="sky-wide:absolute sky-wide:bottom-7 sky-wide:left-1/2 sky-wide:w-190 sky-wide:-translate-x-1/2 sky-wide:p-0 relative z-10 mx-auto w-full max-w-190 px-3 pb-3">
            <div className="num-sm shadow-paper flex flex-wrap justify-between gap-x-6 gap-y-2 border border-sky-1 bg-paper max-h-[28dvh] overflow-y-auto px-4 py-3 text-paper-ink md:px-6 md:py-3.5">
              <span>
                <strong className="font-medium text-paper-accent">
                  Out of time
                </strong>{" "}
                · {loser?.name ?? "someone"}
              </span>
              <span>
                {answers.map((a) => a.text).join(" · ") || "no answers"}
              </span>
            </div>
          </div>
        )}

        {phase === "merger" && (
          <div className="sky-wide:absolute sky-wide:right-10 sky-wide:bottom-9 sky-wide:p-0 relative z-10 flex justify-center px-3 pb-3">
            <LogbookCard
              tilt={1.5}
              className="flex w-85 max-w-full flex-col gap-2 px-6 pt-5 pb-5"
            >
              <p className="label m-0 text-paper-label">Final sky · {code}</p>
              <p className="m-0 font-serif text-[32px] leading-9">
                {answers.length} named · <em>{loser?.name ?? "someone"}</em> ran
                out
              </p>
              <div className="flex flex-wrap gap-2.5 pt-1">
                <Button
                  surface="paper"
                  onClick={room.restart}
                  disabled={!room.me}
                >
                  Play again
                </Button>
                <ButtonLink
                  href="/stargazing"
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
    </StargazingScreen>
  );
}

/** The player's own turn. The clock is read once, so the ring doesn't restart on every tick. */
function MyTurn({
  secondsLeft,
  status,
  onChange,
  onSubmit,
}: {
  secondsLeft: number;
  status: string;
  onChange: (text: string) => void;
  onSubmit: (text: string) => void;
}) {
  const [initial] = useState(secondsLeft);
  return (
    <AnswerInput
      label="Your observation"
      secondsLeft={initial}
      status={status}
      submitLabel="Log it ↵"
      onChange={onChange}
      onSubmit={onSubmit}
    />
  );
}

function NameCard({ onPick }: { onPick: (name: string) => void }) {
  const [draft, setDraft] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    if (draft.trim()) onPick(draft.trim());
  }
  return (
    <LogbookCard
      as="form"
      onSubmit={submit}
      tilt={-1.5}
      className="flex w-85 max-w-full flex-col gap-1.5 px-6 pt-5 pb-5 [--rule:36px]"
    >
      <label htmlFor="player-name" className="label text-paper-label">
        Your name in the sky
      </label>
      <input
        id="player-name"
        autoFocus
        autoComplete="off"
        maxLength={20}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="your name"
        className="hand-lg h-14 w-full border-0 bg-transparent p-0 text-paper-ink caret-paper-accent placeholder:text-paper-ink/45 focus-visible:outline-none"
      />
      <div className="pt-1.5">
        <Button type="submit" surface="paper" disabled={!draft.trim()}>
          Join →
        </Button>
      </div>
    </LogbookCard>
  );
}

/** The empty sky, with one card or line on it. */
function Notice({
  code,
  children,
}: {
  code: string;
  children: React.ReactNode;
}) {
  return (
    <StargazingScreen
      phaseKey="notice"
      overline={`Stargazing ${code}`}
      title={["Every star begins as", "a cloud"]}
      field={null}
    >
      <div className="sky-dock sky-wide:absolute sky-wide:bottom-9 sky-wide:left-1/2 sky-wide:-translate-x-1/2 sky-wide:p-0 relative z-10 flex justify-center px-3 pb-6 text-ink">
        {children}
      </div>
    </StargazingScreen>
  );
}
