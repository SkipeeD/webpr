/**
 * What the room server (apps/rooms) sends and accepts. Keep in step with apps/rooms/src/phases.ts
 * until the two share a package.
 */
export type RoomPhase =
  "lobby" | "round" | "reveal" | "supernova" | "remnants" | "merger";

export type RoomPlayer = { id: string; name: string };
export type RoomAnswer = { playerId: string; text: string; answerId: number };

/** The room's state as every player sees it. `now` is the server's clock when it was sent. */
export type RoomSnapshot = {
  type: "state";
  phase: RoomPhase;
  /** Seat order, clockwise. */
  players: RoomPlayer[];
  /** Whose turn it is, as an index into players (during the round). */
  turn: number;
  answers: RoomAnswer[];
  /** This round's question; null in the lobby. */
  question: string | null;
  /** Index of the round being played, of `rounds`. */
  round: number;
  rounds: number;
  /** The current player's live text, visible to everyone. */
  typing: string;
  /** The first player who couldn't answer in time. */
  loserId: string | null;
  endsAt: number | null;
  now: number;
};

export type RejectReason =
  "not-your-turn" | "empty" | "taken" | "unknown" | "unavailable";
export type RoomRejected = { type: "rejected"; reason: RejectReason };

export type RoomMessage = RoomSnapshot | RoomRejected;
