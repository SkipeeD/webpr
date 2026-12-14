"use client";

import { useMemo, useState, type FormEvent } from "react";
import { AnswerInput } from "@/components/AnswerInput";
import { Button, ButtonLink } from "@/components/Button";
import { LogbookCard } from "@/components/LogbookCard";
import { PlayerStar } from "@/components/multiplayer/PlayerStar";
import { RoomChat } from "@/components/multiplayer/RoomChat";
import { StargazingScreen } from "@/components/multiplayer/StargazingScreen";
import { useInBrowser } from "@/lib/browser";
import type { RejectReason } from "@/lib/room-protocol";
import { RARITY, stargazingView } from "@/lib/stargazing";
import { useRoom } from "@/lib/useRoom";

const NAME_KEY = "redshift:player-name";

const TIERS = [
  ["bg-tier-orbit", "Orbit"],
  ["bg-tier-solar", "Solar"],
  ["bg-tier-interstellar", "Interstellar"],
  ["bg-tier-nebula", "Nebula"],
  ["bg-tier-galaxy", "Galaxy"],
  ["bg-tier-redshift", "Redshift"],
] as const;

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
export function StargazingRoom({
  code,
  accountName,
}: {
  code: string;
  /** The signed-in player's star name, when they have one. */
  accountName: string | null;
}) {
  const inBrowser = useInBrowser();
  const [chosen, setChosen] = useState<string | null>(null);
  const name =
    accountName ??
    chosen ??
    (inBrowser ? sessionStorage.getItem(NAME_KEY) : null);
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
  const { phase, players, winnerIds } = snapshot;
  const lastAnswer = snapshot.answers.at(-1);
  const lastName = players.find((p) => p.id === lastAnswer?.playerId)?.name;
  const here = players.filter((p) => p.online);
  const waiting = here.filter((p) => p.id !== room.hostId && !p.ready).length;
  const hostName =
    players.find((p) => p.id === room.hostId)?.name ?? "the host";
  const winners = players
    .filter((p) => winnerIds.includes(p.id))
    .map((p) => p.name)
    .join(" and ");

  return (
    <StargazingScreen
      phaseKey={`${phase}-${snapshot.round}`}
      overline={view.overline}
      title={view.title}
      sub={view.sub}
      field={
        <ul className="player-field pointer-events-none relative z-10 m-0 list-none p-0">
          {view.seated.map(({ player, seat, star }) => (
            <PlayerStar
              key={player.id}
              seat={seat}
              star={star}
              eatenBy={
                star.swallowedBy
                  ? view.seated.find((s) => s.player.id === snapshot.eaterId)
                      ?.seat
                  : undefined
              }
            />
          ))}
          {view.seated
            .filter(({ star }) => star.burst)
            .flatMap(({ player, seat, star }) =>
              [0, 1, 2].map((i) => (
                <li
                  key={`${star.burst}-${player.id}-${i}`}
                  aria-hidden="true"
                  className={`sky-${star.burst} sky-wide:block hidden`}
                  style={{
                    left: `${seat.x}%`,
                    top: `${seat.y}%`,
                    animationDelay: `${i * (star.burst === "wave" ? 0.25 : 0.4)}s`,
                  }}
                />
              )),
            )}
        </ul>
      }
    >
      {phase === "supernova" && view.seated.some((s) => s.star.burst) && (
        <div
          key={`flash-${snapshot.round}`}
          aria-hidden="true"
          className="sky-flash pointer-events-none absolute inset-0 z-30 opacity-0"
          style={{
            background:
              "radial-gradient(circle at 40% 54%, color-mix(in srgb, var(--star-white) 90%, transparent), color-mix(in srgb, var(--scene-yellow) 35%, transparent) 30%, transparent 70%)",
          }}
        />
      )}
      <div key={`card-${phase}`} className="sky-dock swap-in">
        {phase === "lobby" && (
          <Corner>
            <LogbookCard
              tilt={1.5}
              className="flex w-85 max-w-full flex-col gap-1 px-5 pt-4 pb-4 [--rule:36px] md:gap-1.5 md:px-6 md:pt-5 md:pb-5"
            >
              <p className="label m-0 text-paper-label">Stargazing code</p>
              <p className="m-0 font-serif text-[40px] leading-10 tracking-[0.08em] md:text-[56px] md:leading-[56px]">
                {code}
              </p>
              <p className="num-xs m-0 leading-9 text-paper-ink-muted">
                {room.rejected
                  ? REFUSED[room.rejected.reason]
                  : here.length < 2
                    ? "waiting for someone to join"
                    : waiting
                      ? `waiting for ${waiting} to be ready`
                      : room.isHost
                        ? "everyone is ready"
                        : `ready · ${hostName} begins`}
              </p>
              <div className="flex flex-wrap gap-2.5">
                {room.isHost ? (
                  <Button
                    surface="paper"
                    onClick={room.start}
                    disabled={here.length < 2 || waiting > 0}
                  >
                    Begin observing →
                  </Button>
                ) : (
                  <Button
                    surface="paper"
                    onClick={() => room.ready(!room.me?.ready)}
                    disabled={!room.me}
                    aria-pressed={room.me?.ready ?? false}
                  >
                    {room.me?.ready ? "Not ready" : "I’m ready ✓"}
                  </Button>
                )}
                <Button
                  surface="paper"
                  variant="secondary"
                  onClick={copyInvite}
                >
                  {copied ? "Link copied" : "Copy invite"}
                </Button>
              </div>
              {!room.me && players.length >= 6 && (
                <p className="num-xs m-0 text-paper-accent">This sky is full</p>
              )}
            </LogbookCard>
          </Corner>
        )}

        {phase === "round" && (
          <Corner>
            {room.myTurn ? (
              // Keyed by when the turn ends: every turn starts with an empty box and a fresh
              // clock, while a refused answer keeps what was typed.
              <MyTurn
                key={snapshot.endsAt}
                secondsLeft={room.secondsLeft ?? 20}
                rejected={room.rejected}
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
                {lastAnswer && (
                  <p className="num-xs m-0 text-paper-ink-muted">
                    {lastName}: {lastAnswer.text} —{" "}
                    {RARITY[lastAnswer.tier].join(", ")} · +{lastAnswer.points}
                  </p>
                )}
              </LogbookCard>
            )}
          </Corner>
        )}

        {(phase === "reveal" || phase === "supernova") && (
          <Corner>
            <ul className="num-xs m-0 flex max-w-72 list-none flex-wrap justify-center gap-x-3 gap-y-1 border border-sky-1 bg-paper px-4 py-3 text-paper-ink shadow-paper">
              {TIERS.map(([tier, label]) => (
                <li key={tier} className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className={`size-2.5 rounded-full ${tier}`}
                  />
                  {label}
                </li>
              ))}
            </ul>
          </Corner>
        )}

        {phase === "merger" && (
          <Corner>
            <LogbookCard
              tilt={1.5}
              className="flex w-85 max-w-full flex-col gap-2 px-6 pt-5 pb-5"
            >
              <p className="label m-0 text-paper-label">Final sky · {code}</p>
              <p className="m-0 font-serif text-[32px] leading-9">
                <em>{winners || "Nobody"}</em> after {snapshot.round + 1} rounds
              </p>
              <div className="flex flex-wrap gap-2.5 pt-1">
                {room.isHost ? (
                  <Button surface="paper" onClick={room.restart}>
                    Back to lobby
                  </Button>
                ) : (
                  <p className="num-xs m-0 self-center text-paper-ink-muted">
                    Lobby in {room.secondsLeft ?? 0}s
                  </p>
                )}
                <ButtonLink
                  href="/stargazing"
                  surface="paper"
                  variant="secondary"
                >
                  Leave
                </ButtonLink>
              </div>
            </LogbookCard>
          </Corner>
        )}
      </div>
      <div className="room-chat sky-wide:absolute sky-wide:top-6 sky-wide:right-6 sky-wide:mx-0 sky-wide:w-85 sky-wide:max-w-85 sky-wide:p-0 relative z-10 mx-auto w-full max-w-85 px-3 pb-3">
        <RoomChat
          messages={snapshot.chat}
          myId={room.me?.id ?? null}
          onSend={room.chat}
        />
      </div>
    </StargazingScreen>
  );
}

/** Where a phase's card sits: bottom right of a wide sky, in the flow on smaller screens. */
function Corner({ children }: { children: React.ReactNode }) {
  return (
    <div className="sky-wide:absolute sky-wide:right-6 sky-wide:bottom-6 sky-wide:w-85 sky-wide:p-0 relative z-10 flex justify-center px-3 pb-3">
      {children}
    </div>
  );
}

/** The player's own turn. The clock is read once, so the ring doesn't restart on every tick. */
function MyTurn({
  secondsLeft,
  rejected,
  onChange,
  onSubmit,
}: {
  secondsLeft: number;
  rejected: { reason: RejectReason; suggestion?: string | null } | null;
  onChange: (text: string) => void;
  onSubmit: (text: string) => void;
}) {
  const [initial] = useState(secondsLeft);
  // The same object until a new refusal, so the field is re-selected once per refusal.
  const notice = useMemo(
    () =>
      rejected
        ? {
            text: REFUSED[rejected.reason],
            suggestion: rejected.suggestion,
          }
        : undefined,
    [rejected],
  );
  return (
    <AnswerInput
      label="Your observation"
      secondsLeft={initial}
      status="no repeats"
      submitLabel="Log it ↵"
      notice={notice}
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
