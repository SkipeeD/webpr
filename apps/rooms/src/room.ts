import { DurableObject } from "cloudflare:workers";
import {
  initialState,
  next,
  submitError,
  type RoomEvent,
  type RoomState,
} from "./phases";

/** What each socket remembers about its player; survives the object hibernating. */
type Attachment = { playerId: string } | null;

export class Room extends DurableObject<Env> {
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
      const players = (await this.load()).players.length;
      await this.apply({ type: "start", first: Math.floor(Math.random() * players) });
    } else if (msg.type === "restart") {
      await this.apply({ type: "restart" });
    } else if (msg.type === "typing" && typeof msg.text === "string") {
      await this.apply({ type: "typing", playerId, text: msg.text });
    } else if (msg.type === "submit" && typeof msg.text === "string") {
      const reason = submitError(await this.load(), playerId, msg.text);
      if (reason) ws.send(JSON.stringify({ type: "rejected", reason }));
      else await this.apply({ type: "submit", playerId, text: msg.text });
    }
  }

  webSocketClose(ws: WebSocket, code: number) {
    // A player who leaves mid-turn simply runs out their clock.
    ws.close(code);
  }

  async alarm() {
    await this.apply({ type: "timeout" });
  }

  private async load(): Promise<RoomState> {
    return (await this.ctx.storage.get<RoomState>("state")) ?? initialState();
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

  private snapshot(state: RoomState) {
    return { type: "state", ...state, now: Date.now() };
  }

  private broadcast(message: object) {
    const text = JSON.stringify(message);
    for (const ws of this.ctx.getWebSockets()) ws.send(text);
  }
}
