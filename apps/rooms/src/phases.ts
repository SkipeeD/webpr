export type PhaseId = "lobby" | "round" | "reveal" | "supernova" | "merger";

export const TURN_MS = 20_000;
/**
 * How long a round runs: longer when there is more to name. Once it is up, the lap in play
 * finishes and the round ends, so everyone has had equal turns.
 */
export function roundMs(answers: number): number {
  if (answers < 30) return 45_000;
  return answers <= 100 ? 60_000 : 90_000;
}
/** Timed phases after the round. A phase without an entry waits for an event instead. */
export const PHASE_MS: Partial<Record<PhaseId, number>> = {
  reveal: 5_000,
  supernova: 5_000,
  merger: 12_000,
};

export const LIVES = 3;
/** 0 nebula, 1 main sequence, 2 red giant, 3 supergiant, 4 black hole. */
export const BLACK_HOLE = 4;
/** Questions drawn for a game. When they run out the best star left wins. */
export const QUESTIONS = 12;

export const MAX_PLAYERS = 6;
export const MAX_ANSWER_LENGTH = 80;
export const MAX_CHAT_LENGTH = 160;
const CHAT_KEPT = 30;
const ASKED_KEPT = 200;

export type Player = {
  id: string;
  name: string;
  ready: boolean;
  /** Has a socket open. */
  online: boolean;
  lives: number;
  stage: number;
};
export type Tier =
  "orbit" | "solar" | "interstellar" | "nebula" | "galaxy" | "redshift";
export type Answer = {
  playerId: string;
  text: string;
  /** What the API matched the text to, and how rare it is. */
  answerId: number;
  tier: Tier;
  points: number;
};
/** A target from a past survey (services/api/app/rooms.py). */
/** `answers` is how many the question has, which sets the round's length. */
export type Question = { promptId: number; text: string; answers: number };
export type Fate = "evolved" | "damaged" | "eaten" | "safe";
export type Result = { average: number; fate: Fate };
/** `from` is null for a notice from the room itself. */
export type ChatMessage = {
  id: number;
  from: string | null;
  name: string;
  text: string;
};

export type RoomState = {
  phase: PhaseId;
  /** Seat order, clockwise. */
  players: Player[];
  /** Index into players; only meaningful during the round. */
  turn: number;
  /** The seat that opened this round. A lap is complete when the turn passes it again. */
  first: number;
  /** Every answer given this round, in order. Duplicates are compared with normalise(). */
  answers: Answer[];
  /** Turns each player let run out this round. Each counts as zero points. */
  missed: Record<string, number>;
  /** How the round went, by player id. Empty until the reveal. */
  results: Record<string, Result>;
  /** The black hole that eats this round, when one does. */
  eaterId: string | null;
  winnerIds: string[];
  /** This game's questions, one a round. Kept from the players until their round. */
  questions: Question[];
  /** Index into questions. */
  round: number;
  /** What the player whose turn it is has typed so far, visible to everyone. */
  typing: string;
  /** When the current turn or phase ends (ms since epoch), or null when it waits for an event. */
  endsAt: number | null;
  roundEndsAt: number | null;
  chat: ChatMessage[];
  /** Prompt ids this room has played, newest last, so games don't repeat questions. */
  asked: number[];
};

export type RoomEvent =
  /** A new player in the lobby, or someone coming back to their seat. */
  | { type: "join"; player: { id: string; name: string } }
  | { type: "leave"; playerId: string }
  | { type: "ready"; playerId: string; ready: boolean }
  /** `first` is the seat that goes first: chosen at random by the room, so the function stays pure. */
  | { type: "start"; playerId: string; first: number; questions: Question[] }
  | { type: "restart"; playerId: string }
  | { type: "chat"; playerId: string; name: string; text: string }
  | { type: "typing"; playerId: string; text: string }
  | {
      type: "submit";
      playerId: string;
      text: string;
      answerId: number;
      tier: Tier;
      points: number;
    }
  | { type: "timeout" };

export const initialState = (): RoomState => ({
  phase: "lobby",
  players: [],
  turn: 0,
  first: 0,
  answers: [],
  missed: {},
  results: {},
  eaterId: null,
  winnerIds: [],
  questions: [],
  round: 0,
  typing: "",
  endsAt: null,
  roundEndsAt: null,
  chat: [],
  asked: [],
});

/** "Fémur", " femur " and "FEMUR" are the same answer. */
export function normalise(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

/** The host is whoever has been here longest. Only they can start a game. */
export function hostOf(players: Player[]): string | null {
  return players.find((p) => p.online)?.id ?? null;
}

export function canStart(state: RoomState, playerId: string): boolean {
  const host = hostOf(state.players);
  const here = state.players.filter((p) => p.online);
  return (
    state.phase === "lobby" &&
    playerId === host &&
    here.length >= 2 &&
    here.every((p) => p.id === host || p.ready)
  );
}

/** "unknown" and "unavailable" come from checking the answer with the API (room.ts). */
export type SubmitError =
  "not-your-turn" | "empty" | "taken" | "unknown" | "unavailable";

export function submitError(
  state: RoomState,
  playerId: string,
  text: string,
  /** Once known, so two spellings of one answer count as the same. */
  answerId?: number,
): SubmitError | null {
  if (state.phase !== "round" || state.players[state.turn]?.id !== playerId) {
    return "not-your-turn";
  }
  const answer = normalise(text);
  if (!answer) return "empty";
  if (
    state.answers.some(
      (a) => normalise(a.text) === answer || a.answerId === answerId,
    )
  ) {
    return "taken";
  }
  return null;
}

function say(
  state: RoomState,
  from: string | null,
  name: string,
  text: string,
): ChatMessage[] {
  const id = (state.chat.at(-1)?.id ?? 0) + 1;
  return [...state.chat, { id, from, name, text }].slice(-CHAT_KEPT);
}

const alive = (p: Player) => p.lives > 0;

/** The next seat that can play, clockwise from `from`, and whether that passed the opener. */
function seatAfter(players: Player[], from: number, first: number) {
  const n = players.length;
  let lapped = false;
  for (let step = 1; step <= n; step++) {
    const seat = (from + step) % n;
    if (seat === first) lapped = true;
    if (alive(players[seat]) && players[seat].online) {
      return { seat, lapped };
    }
  }
  return { seat: from, lapped: true };
}

function openRound(state: RoomState, round: number, first: number, now: number): RoomState {
  return {
    ...state,
    phase: "round",
    round,
    asked: [...state.asked, state.questions[round].promptId].slice(-ASKED_KEPT),
    turn: first,
    first,
    answers: [],
    missed: {},
    results: {},
    eaterId: null,
    typing: "",
    endsAt: now + TURN_MS,
    roundEndsAt: now + roundMs(state.questions[round].answers),
  };
}

/**
 * The best average evolves, the worst loses a life. Once there is a black hole that isn't itself
 * among the worst, the worst are eaten instead: out of the game, however many lives they had.
 */
export function judge(state: RoomState) {
  const playing = state.players.filter(alive);
  const averages = new Map(
    playing.map((p) => {
      const mine = state.answers.filter((a) => a.playerId === p.id);
      const turns = mine.length + (state.missed[p.id] ?? 0);
      const total = mine.reduce((sum, a) => sum + a.points, 0);
      return [p.id, turns ? total / turns : 0];
    }),
  );
  const best = Math.max(...averages.values());
  const worst = Math.min(...averages.values());
  const eater =
    best === worst
      ? undefined
      : playing.find(
          (p) => p.stage === BLACK_HOLE && averages.get(p.id) !== worst,
        );
  const results: Record<string, Result> = {};
  for (const p of playing) {
    const average = averages.get(p.id)!;
    let fate: Fate = "safe";
    if (best !== worst) {
      if (average === worst) fate = eater ? "eaten" : "damaged";
      else if (average === best && p.stage < BLACK_HOLE) fate = "evolved";
    }
    results[p.id] = { average: Math.round(average), fate };
  }
  const ate = Object.values(results).some((r) => r.fate === "eaten");
  return { results, eaterId: ate ? eater!.id : null };
}

function strike(state: RoomState, now: number): RoomState {
  const players = state.players.map((p) => {
    const fate = state.results[p.id]?.fate;
    if (fate === "evolved") return { ...p, stage: p.stage + 1 };
    if (fate === "damaged") return { ...p, lives: p.lives - 1 };
    if (fate === "eaten") return { ...p, lives: 0 };
    return p;
  });
  return { ...state, players, phase: "supernova", endsAt: now + PHASE_MS.supernova! };
}

/** After the strike: the next question, or the end of the game. */
function carryOn(state: RoomState, now: number): RoomState {
  const left = state.players.filter(alive);
  const present = left.filter((p) => p.online);
  if (
    left.length > 1 &&
    present.length > 0 &&
    state.round + 1 < state.questions.length
  ) {
    // The next seat opens the next round.
    const { seat } = seatAfter(state.players, state.first, state.first);
    return openRound(state, state.round + 1, seat, now);
  }
  const rank = (p: Player) => p.stage * (LIVES + 1) + p.lives;
  const top = Math.max(...left.map(rank));
  return {
    ...state,
    phase: "merger",
    winnerIds: left.filter((p) => rank(p) === top).map((p) => p.id),
    typing: "",
    endsAt: now + PHASE_MS.merger!,
    roundEndsAt: null,
  };
}

/** Everyone still here goes back to get ready again. */
function toLobby(state: RoomState): RoomState {
  const winners = state.players
    .filter((p) => state.winnerIds.includes(p.id))
    .map((p) => p.name)
    .join(" and ");
  return {
    ...initialState(),
    players: state.players.filter((p) => p.online).map(fresh),
    chat: winners ? say(state, null, winners, "won the last game") : state.chat,
    asked: state.asked,
  };
}

/** Finish a turn: pass clockwise, or end the round if its time is up and the lap is complete. */
function endTurn(state: RoomState, now: number): RoomState {
  const { seat, lapped } = seatAfter(state.players, state.turn, state.first);
  if (lapped && state.roundEndsAt !== null && now >= state.roundEndsAt) {
    return {
      ...state,
      ...judge(state),
      phase: "reveal",
      typing: "",
      endsAt: now + PHASE_MS.reveal!,
      roundEndsAt: null,
    };
  }
  return { ...state, turn: seat, typing: "", endsAt: now + TURN_MS };
}

const fresh = (p: Player): Player => ({
  ...p,
  ready: false,
  lives: LIVES,
  stage: 0,
});

/** Pure: the same state, event and time always give the same result. Unfit events change nothing. */
export function next(state: RoomState, event: RoomEvent, now: number): RoomState {
  switch (event.type) {
    case "join": {
      const { id, name } = event.player;
      const known = state.players.find((p) => p.id === id);
      if (known) {
        if (known.online) return state;
        return {
          ...state,
          players: state.players.map((p) =>
            p.id === id ? { ...p, online: true } : p,
          ),
          chat: say(state, null, known.name, "is back"),
        };
      }
      if (state.phase !== "lobby") return state;
      let players = state.players;
      if (players.length >= MAX_PLAYERS) {
        // A full room makes way by dropping someone who has gone.
        const gone = players.find((p) => !p.online);
        if (!gone) return state;
        players = players.filter((p) => p !== gone);
      }
      return {
        ...state,
        players: [...players, fresh({ id, name, online: true } as Player)],
        chat: say(state, null, name, "joined the sky"),
      };
    }

    case "leave": {
      const gone = state.players.find((p) => p.id === event.playerId);
      if (!gone?.online) return state;
      return {
        ...state,
        players: state.players.map((p) =>
          p.id === gone.id ? { ...p, online: false, ready: false } : p,
        ),
        chat: say(state, null, gone.name, "left the sky"),
      };
    }

    case "ready":
      if (
        state.phase !== "lobby" ||
        !state.players.some(
          (p) => p.id === event.playerId && p.ready !== event.ready,
        )
      ) {
        return state;
      }
      return {
        ...state,
        players: state.players.map((p) =>
          p.id === event.playerId ? { ...p, ready: event.ready } : p,
        ),
      };

    case "chat": {
      const text = event.text.trim().slice(0, MAX_CHAT_LENGTH);
      if (!text) return state;
      return { ...state, chat: say(state, event.playerId, event.name, text) };
    }

    case "start": {
      if (!canStart(state, event.playerId) || event.questions.length === 0) {
        return state;
      }
      const players = state.players.filter((p) => p.online).map(fresh);
      const first = Math.min(
        Math.max(Math.trunc(event.first), 0),
        players.length - 1,
      );
      return openRound(
        { ...state, players, winnerIds: [], questions: event.questions },
        0,
        first,
        now,
      );
    }

    case "restart":
      // The host can skip the wait on the winner screen.
      if (state.phase !== "merger" || event.playerId !== hostOf(state.players)) {
        return state;
      }
      return toLobby(state);

    case "typing":
      if (state.phase !== "round" || state.players[state.turn]?.id !== event.playerId) {
        return state;
      }
      return { ...state, typing: event.text.slice(0, MAX_ANSWER_LENGTH) };

    case "submit": {
      const { playerId, answerId, tier, points } = event;
      if (submitError(state, playerId, event.text, answerId)) return state;
      const text = event.text.trim().slice(0, MAX_ANSWER_LENGTH);
      const given = { playerId, text, answerId, tier, points };
      return endTurn({ ...state, answers: [...state.answers, given] }, now);
    }

    case "timeout": {
      if (state.endsAt === null || now < state.endsAt) return state;
      if (state.phase === "round") {
        const id = state.players[state.turn].id;
        const missed = { ...state.missed, [id]: (state.missed[id] ?? 0) + 1 };
        return endTurn({ ...state, missed }, now);
      }
      if (state.phase === "reveal") return strike(state, now);
      if (state.phase === "merger") return toLobby(state);
      return carryOn(state, now);
    }
  }
}
