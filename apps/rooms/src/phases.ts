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
export type Answer = { playerId: string; text: string };

export type RoomState = {
  phase: PhaseId;
  /** Seat order, clockwise. */
  players: Player[];
  /** Index into players; only meaningful during the round. */
  turn: number;
  /** Every answer given this round, in order, across laps. Duplicates are compared with normalise(). */
  answers: Answer[];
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
  | { type: "start"; first: number }
  | { type: "restart" }
  | { type: "typing"; playerId: string; text: string }
  | { type: "submit"; playerId: string; text: string }
  | { type: "timeout" };

export const MAX_PLAYERS = 6;
export const MAX_ANSWER_LENGTH = 40;

export const initialState = (): RoomState => ({
  phase: "lobby",
  players: [],
  turn: 0,
  answers: [],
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

export type SubmitError = "not-your-turn" | "empty" | "taken";

export function submitError(
  state: RoomState,
  playerId: string,
  text: string,
): SubmitError | null {
  if (state.phase !== "round" || state.players[state.turn]?.id !== playerId) {
    return "not-your-turn";
  }
  const answer = normalise(text);
  if (!answer) return "empty";
  if (state.answers.some((a) => normalise(a.text) === answer)) {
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
      if (state.phase !== "lobby" || state.players.length < 2) return state;
      return {
        ...state,
        phase: "round",
        turn: Math.min(Math.max(Math.trunc(event.first), 0), state.players.length - 1),
        answers: [],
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
      if (submitError(state, event.playerId, event.text)) return state;
      const answer = event.text.trim().slice(0, MAX_ANSWER_LENGTH);
      return endTurn({ ...state, answers: [...state.answers, { playerId: event.playerId, text: answer }] }, now);
    }

    case "timeout": {
      if (state.endsAt === null || now < state.endsAt) return state;
      if (state.phase === "round") {
        // The first player who can't answer ends the round and takes the hit.
        const loserId = state.players[state.turn].id;
        return { ...enter(state, "reveal", now), loserId };
      }
      const i = PHASE_ORDER.indexOf(state.phase);
      return enter(state, PHASE_ORDER[Math.min(i + 1, PHASE_ORDER.length - 1)], now);
    }
  }
}
