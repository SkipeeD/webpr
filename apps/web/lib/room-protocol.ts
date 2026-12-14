/**
 * What the room server (apps/rooms) sends and accepts. Keep in step with apps/rooms/src/phases.ts
 * until the two share a package.
 */
export type RoomPhase = "lobby" | "round" | "reveal" | "supernova" | "merger";

export type RoomPlayer = {
  id: string;
  name: string;
  ready: boolean;
  online: boolean;
  lives: number;
  /** 0 nebula to 4 black hole. */
  stage: number;
};
export type RoomTier =
  "orbit" | "solar" | "interstellar" | "nebula" | "galaxy" | "redshift";
export type RoomAnswer = {
  playerId: string;
  text: string;
  tier: RoomTier;
  points: number;
};
export type RoomFate = "evolved" | "damaged" | "eaten" | "safe";
export type RoomChatMessage = {
  id: number;
  /** Null for a notice from the room, such as someone joining. */
  from: string | null;
  name: string;
  text: string;
};

/** The room's state as every player sees it. `now` is the server's clock when it was sent. */
export type RoomSnapshot = {
  type: "state";
  phase: RoomPhase;
  /** Seat order, clockwise. */
  players: RoomPlayer[];
  /** Whose turn it is, as an index into players (during the round). */
  turn: number;
  answers: RoomAnswer[];
  /** Turns each player let run out this round. */
  missed: Record<string, number>;
  /** How the round went, from the reveal on. */
  results: Record<string, { average: number; fate: RoomFate }>;
  eaterId: string | null;
  winnerIds: string[];
  /** This round's question; null in the lobby. */
  question: string | null;
  /** Index of the round being played. */
  round: number;
  /** The current player's live text, visible to everyone. */
  typing: string;
  endsAt: number | null;
  chat: RoomChatMessage[];
  now: number;
};

export type RejectReason =
  "not-your-turn" | "empty" | "taken" | "unknown" | "unavailable";

export type RoomMessage =
  | RoomSnapshot
  /** `suggestion` is an answer the player was probably going for. */
  | { type: "rejected"; reason: RejectReason; suggestion?: string | null }
  /** This socket's public id. */
  | { type: "you"; id: string };
