import { DurableObject } from "cloudflare:workers";
import {
  initialState,
  next,
  ROUNDS,
  submitError,
  type Question,
  type RoomEvent,
  type RoomState,
  type SubmitError,
} from "./phases";

/** What each socket remembers about its player; survives the object hibernating. */
type Attachment = { playerId: string } | null;

/** How long to wait for the API before telling the player to try again. */
const API_TIMEOUT_MS = 8_000;

export class Room extends DurableObject<Env> {
  /** Waiting on the API: other messages and the alarm still arrive meanwhile. */
  private starting = false;
  private checking = false;

  async fetch(_request: Request): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(null satisfies Attachment);
    server.send(JSON.stringify(this.snapshot(await this.load())));
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== "string") return;
    let msg: { type?: unknown; id?: unknown; name?: unknown; text?: unknown };
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    if (msg.type === "join") {
      const id = typeof msg.id === "string" ? msg.id.slice(0, 64) : "";
      const name = typeof msg.name === "string" ? msg.name.trim().slice(0, 20) : "";
      if (!id || !name) return;
      ws.serializeAttachment({ playerId: id } satisfies Attachment);
      await this.apply({ type: "join", player: { id, name } });
      // Joining again (a refresh) changes nothing in the state, so tell this socket directly.
      ws.send(JSON.stringify(this.snapshot(await this.load())));
      return;
    }

    // Everything else needs a player, taken from the socket, never from the message.
    const playerId = (ws.deserializeAttachment() as Attachment)?.playerId;
    if (!playerId) return;

    if (msg.type === "start") {
      await this.start(ws);
    } else if (msg.type === "restart") {
      await this.apply({ type: "restart" });
    } else if (msg.type === "typing" && typeof msg.text === "string") {
      await this.apply({ type: "typing", playerId, text: msg.text });
    } else if (msg.type === "submit" && typeof msg.text === "string") {
      await this.submit(ws, playerId, msg.text);
    }
  }

  private async start(ws: WebSocket) {
    const { phase, players } = await this.load();
    if (this.starting || phase !== "lobby" || players.length < 2) return;
    this.starting = true;
    try {
      const asked = await this.api<{ prompt_id: number; text: string }[]>(
        `/api/rooms/questions?count=${ROUNDS}`,
      );
      if (!asked?.length) return this.reject(ws, "unavailable");
      const questions: Question[] = asked.map((q) => ({
        promptId: q.prompt_id,
        text: q.text,
      }));
      const first = Math.floor(Math.random() * players.length);
      await this.apply({ type: "start", first, questions });
    } finally {
      this.starting = false;
    }
  }

  private async submit(ws: WebSocket, playerId: string, text: string) {
    if (this.checking) return;
    const state = await this.load();
    const early = submitError(state, playerId, text);
    if (early) return this.reject(ws, early);
    this.checking = true;
    try {
      const found = await this.api<{ answer_id: number | null }>(
        "/api/rooms/check",
        { prompt_id: state.questions[state.round]?.promptId, text },
      );
      if (!found) return this.reject(ws, "unavailable");
      if (found.answer_id === null) return this.reject(ws, "unknown");
      const answerId = found.answer_id;
      const late = submitError(await this.load(), playerId, text, answerId);
      if (late) return this.reject(ws, late);
      await this.apply({ type: "submit", playerId, text, answerId });
    } finally {
      this.checking = false;
    }
  }

  /** Call the game API. Null when it fails or takes too long. */
  private async api<T>(path: string, body?: object): Promise<T | null> {
    try {
      const response = await fetch(`${this.env.API_URL}${path}`, {
        method: body ? "POST" : "GET",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(API_TIMEOUT_MS),
      });
      return response.ok ? ((await response.json()) as T) : null;
    } catch {
      return null;
    }
  }

  private reject(ws: WebSocket, reason: SubmitError) {
    ws.send(JSON.stringify({ type: "rejected", reason }));
  }

  webSocketClose(ws: WebSocket, code: number) {
    // A player who leaves mid-turn simply runs out their clock.
    ws.close(code);
  }

  async alarm() {
    // An answer sent in time is still being checked: don't time its player out.
    if (this.checking) {
      await this.ctx.storage.setAlarm(Date.now() + 500);
      return;
    }
    await this.apply({ type: "timeout" });
  }

  private async load(): Promise<RoomState> {
    const stored = await this.ctx.storage.get<RoomState>("state");
    // Spread over the defaults, for rooms saved before a field existed.
    return { ...initialState(), ...stored };
  }

  /** Run an event through the pure state machine, save, tell everyone, and set the next alarm. */
  private async apply(event: RoomEvent) {
    const before = await this.load();
    const after = next(before, event, Date.now());
    if (after === before) return;
    await this.ctx.storage.put("state", after);
    this.broadcast(this.snapshot(after));
    if (after.endsAt !== null && after.endsAt !== before.endsAt) {
      await this.ctx.storage.setAlarm(after.endsAt);
    }
  }

  private snapshot({ questions, ...state }: RoomState) {
    // Only the question being played leaves the room.
    return {
      type: "state",
      ...state,
      question: questions[state.round]?.text ?? null,
      rounds: questions.length || ROUNDS,
      now: Date.now(),
    };
  }

  private broadcast(message: object) {
    const text = JSON.stringify(message);
    for (const ws of this.ctx.getWebSockets()) ws.send(text);
  }
}
