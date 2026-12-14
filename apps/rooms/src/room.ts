import { DurableObject } from "cloudflare:workers";
import {
  canStart,
  initialState,
  next,
  QUESTIONS,
  submitError,
  type Question,
  type RoomEvent,
  type RoomState,
  type SubmitError,
  type Tier,
} from "./phases";

/** What each socket remembers about its player; survives the object hibernating. */
type Attachment = { playerId: string; name: string; saidAt?: number } | null;

/** How long to wait for the API before telling the player to try again. */
const API_TIMEOUT_MS = 8_000;
const CHAT_GAP_MS = 600;

/**
 * A player's public id, from the key only their own tab knows. Ids are sent to everyone, so
 * joining with one you saw must not put you in that player's seat.
 */
async function publicId(key: string) {
  const bytes = new TextEncoder().encode(key);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(hash.slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("");
}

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
    let msg: {
      type?: unknown;
      key?: unknown;
      name?: unknown;
      text?: unknown;
      ready?: unknown;
    };
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    if (msg.type === "join") {
      const key = typeof msg.key === "string" ? msg.key.slice(0, 64) : "";
      const name = typeof msg.name === "string" ? msg.name.trim().slice(0, 20) : "";
      if (!key || !name) return;
      const id = await publicId(key);
      ws.serializeAttachment({ playerId: id, name } satisfies Attachment);
      ws.send(JSON.stringify({ type: "you", id }));
      await this.apply({ type: "join", player: { id, name } });
      // Joining twice changes nothing in the state, so tell this socket directly.
      ws.send(JSON.stringify(this.snapshot(await this.load())));
      return;
    }

    // Everything else needs a player, taken from the socket, never from the message.
    const me = ws.deserializeAttachment() as Attachment;
    if (!me) return;
    const { playerId, name } = me;

    if (msg.type === "start") {
      await this.start(ws, playerId);
    } else if (msg.type === "restart") {
      await this.apply({ type: "restart", playerId });
    } else if (msg.type === "ready") {
      await this.apply({ type: "ready", playerId, ready: msg.ready === true });
    } else if (msg.type === "chat" && typeof msg.text === "string") {
      const now = Date.now();
      if (now - (me.saidAt ?? 0) < CHAT_GAP_MS) return;
      ws.serializeAttachment({ ...me, saidAt: now } satisfies Attachment);
      await this.apply({ type: "chat", playerId, name, text: msg.text });
    } else if (msg.type === "typing" && typeof msg.text === "string") {
      await this.apply({ type: "typing", playerId, text: msg.text });
    } else if (msg.type === "submit" && typeof msg.text === "string") {
      await this.submit(ws, playerId, msg.text);
    }
  }

  private async start(ws: WebSocket, playerId: string) {
    if (this.starting || !canStart(await this.load(), playerId)) return;
    this.starting = true;
    try {
      const before = await this.load();
      const skip = before.asked.map((id) => `&exclude=${id}`).join("");
      const asked = await this.api<
        { prompt_id: number; text: string; answers: number }[]
      >(`/api/rooms/questions?count=${QUESTIONS}${skip}`);
      if (!asked?.length) return this.reject(ws, "unavailable");
      const questions: Question[] = asked.map((q) => ({
        promptId: q.prompt_id,
        text: q.text,
        answers: q.answers,
      }));
      const { players } = await this.load();
      const here = players.filter((p) => p.online).length;
      const first = Math.floor(Math.random() * here);
      await this.apply({ type: "start", playerId, first, questions });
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
      const found = await this.api<{
        answer_id: number | null;
        answer: string | null;
        suggestion: string | null;
        tier: Tier | null;
        points: number;
      }>("/api/rooms/check", {
        prompt_id: state.questions[state.round]?.promptId,
        text,
      });
      if (!found) return this.reject(ws, "unavailable");
      const { answer_id: answerId, tier, points } = found;
      if (answerId === null || tier === null) {
        return this.reject(ws, "unknown", found.suggestion);
      }
      const late = submitError(await this.load(), playerId, text, answerId);
      if (late) return this.reject(ws, late);
      // The answer it matched is what everyone sees, however it was spelled.
      await this.apply({
        type: "submit",
        playerId,
        text: found.answer ?? text,
        answerId,
        tier,
        points,
      });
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

  private reject(ws: WebSocket, reason: SubmitError, suggestion?: string | null) {
    ws.send(JSON.stringify({ type: "rejected", reason, suggestion }));
  }

  async webSocketClose(ws: WebSocket, code: number) {
    // 1005 and 1006 only report how a socket ended; they can't be sent back.
    ws.close(code === 1005 || code === 1006 ? 1000 : code);
    await this.gone(ws);
  }

  async webSocketError(ws: WebSocket) {
    await this.gone(ws);
  }

  /** Mark a player as away once their last socket closes. A turn of theirs just runs out. */
  private async gone(ws: WebSocket) {
    const me = ws.deserializeAttachment() as Attachment;
    if (!me) return;
    const still = this.ctx.getWebSockets().some(
      (other) =>
        other !== ws &&
        other.readyState === WebSocket.OPEN &&
        (other.deserializeAttachment() as Attachment)?.playerId === me.playerId,
    );
    if (!still) await this.apply({ type: "leave", playerId: me.playerId });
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
    // A room saved by an older version starts over.
    return stored?.asked ? stored : initialState();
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

  /** What players see. The round's own clock is left out: they only get their turn's. */
  private snapshot({ questions, asked, roundEndsAt, ...state }: RoomState) {
    return {
      type: "state",
      ...state,
      // Only the question being played leaves the room.
      question: questions[state.round]?.text ?? null,
      now: Date.now(),
    };
  }

  private broadcast(message: object) {
    const text = JSON.stringify(message);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws.readyState === WebSocket.OPEN) ws.send(text);
    }
  }
}
