export const PHASE_ORDER = [
  "lobby",
  "round",
  "reveal",
  "supernova",
  "remnants",
  "merger",
] as const;
export type PhaseId = (typeof PHASE_ORDER)[number];

export const TURN_MS = 25_000;
/** Timed phases after the round. A phase without an entry waits for an event instead. */
export const PHASE_MS: Partial<Record<PhaseId, number>> = {
  reveal: 4_000,
  supernova: 4_000,
  remnants: 3_000,
};

export type Player = { id: string; name: string };
export type Answer = { playerId: string; text: string; answerId: number };
/** A target from a past survey (services/api/app/rooms.py). */
export type Question = { promptId: number; text: string };

/** One question a round. */
export const ROUNDS = 6;

export type RoomState = {
  phase: PhaseId;
  /** Seat order, clockwise. */
  players: Player[];
  /** Index into players; only meaningful during the round. */
  turn: number;
  /** Every answer given this round, in order, across laps. Duplicates are compared with normalise(). */
  answers: Answer[];
  /** This game's questions, one a round. Kept from the players until their round. */
  questions: Question[];
  /** Index into questions. */
  round: number;
  /** The first player who couldn't answer in time: hit by the rarest answer's supernova. */
  loserId: string | null;
  /** What the player whose turn it is has typed so far, visible to everyone. */
  typing: string;
  /** When the current turn or phase ends (ms since epoch), or null when it waits for an event. */
  endsAt: number | null;
};

export type RoomEvent =
  | { type: "join"; player: Player }
  /** `first` is the seat that goes first: chosen at random by the room, so the function stays pure. */
  | { type: "start"; first: number; questions: Question[] }
  | { type: "restart" }
  | { type: "typing"; playerId: string; text: string }
  /** `answerId` is what the API matched the text to. */
  | { type: "submit"; playerId: string; text: string; answerId: number }
  | { type: "timeout" };

export const MAX_PLAYERS = 6;
export const MAX_ANSWER_LENGTH = 40;

export const initialState = (): RoomState => ({
  phase: "lobby",
  players: [],
  turn: 0,
  answers: [],
  questions: [],
  round: 0,
  loserId: null,
  typing: "",
  endsAt: null,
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

function enter(state: RoomState, phase: PhaseId, now: number): RoomState {
  const ms = PHASE_MS[phase];
  return { ...state, phase, typing: "", endsAt: ms === undefined ? null : now + ms };
}

/** Finish a turn with an answer: pass clockwise, and after the last seat start another lap. */
function endTurn(state: RoomState, now: number): RoomState {
  const turn = (state.turn + 1) % state.players.length;
  return { ...state, turn, typing: "", endsAt: now + TURN_MS };
}

/** Pure: the same state, event and time always give the same result. Unfit events change nothing. */
export function next(state: RoomState, event: RoomEvent, now: number): RoomState {
  switch (event.type) {
    case "join":
      if (
        state.phase !== "lobby" ||
        state.players.length >= MAX_PLAYERS ||
        state.players.some((p) => p.id === event.player.id)
      ) {
        return state;
      }
      return { ...state, players: [...state.players, event.player] };

    case "start":
      if (
        state.phase !== "lobby" ||
        state.players.length < 2 ||
        event.questions.length === 0
      ) {
        return state;
      }
      return {
        ...state,
        phase: "round",
        turn: Math.min(Math.max(Math.trunc(event.first), 0), state.players.length - 1),
        answers: [],
        questions: event.questions,
        round: 0,
        loserId: null,
        typing: "",
        endsAt: now + TURN_MS,
      };

    case "restart":
      // Same players, same seats, a fresh game.
      if (state.phase !== "merger") return state;
      return { ...initialState(), players: state.players };

    case "typing":
      if (state.phase !== "round" || state.players[state.turn]?.id !== event.playerId) {
        return state;
      }
      return { ...state, typing: event.text.slice(0, MAX_ANSWER_LENGTH) };

    case "submit": {
      const { playerId, answerId } = event;
      if (submitError(state, playerId, event.text, answerId)) return state;
      const answer = event.text.trim().slice(0, MAX_ANSWER_LENGTH);
      const given = { playerId, text: answer, answerId };
      return endTurn({ ...state, answers: [...state.answers, given] }, now);
    }

    case "timeout": {
      if (state.endsAt === null || now < state.endsAt) return state;
      if (state.phase === "round") {
        // The first player who can't answer ends the round and takes the hit.
        const loserId = state.players[state.turn].id;
        return { ...enter(state, "reveal", now), loserId };
      }
      if (
        state.phase === "remnants" &&
        state.round + 1 < state.questions.length
      ) {
        // The next question. `turn` is still on whoever ran out, so they go first.
        return {
          ...state,
          phase: "round",
          round: state.round + 1,
          answers: [],
          loserId: null,
          endsAt: now + TURN_MS,
        };
      }
      const i = PHASE_ORDER.indexOf(state.phase);
      return enter(state, PHASE_ORDER[Math.min(i + 1, PHASE_ORDER.length - 1)], now);
    }
  }
}
